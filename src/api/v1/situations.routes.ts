import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, requireRole, AuthenticatedRequest } from '../../middleware/auth';
import { UserRole } from '../../auth/UserContext';
import { validateRequest, validateQuery } from '../../middleware/validation';
import { SituationRepository } from '../../storage/SituationRepository';
import { CreateSituationDTO, UpdateSituationDTO, SituationStatus } from '../../models/Situation';
import { getFirestore } from '../../config/firebase';

const router = Router();

// Lazy-load repository to avoid Firebase initialization at module load
let situationRepo: SituationRepository;
const getRepo = () => {
  if (!situationRepo) {
    situationRepo = new SituationRepository(getFirestore());
  }
  return situationRepo;
};

// Validation schemas
const createSituationSchema = z.object({
  type: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

const updateSituationSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

const querySchema = z.object({
  type: z.string().optional(),
  status: z.enum(['open', 'closed']).optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  offset: z.coerce.number().int().nonnegative().optional(),
});

/**
 * @openapi
 * /core/v1/situations:
 *   post:
 *     tags:
 *       - Situations
 *     summary: Create a new situation
 *     description: Creates a new situation within the authenticated user's tenant
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CreateSituation'
 *     responses:
 *       201:
 *         description: Situation created successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Situation'
 *       400:
 *         description: Invalid request data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized - missing or invalid token
 *       403:
 *         description: Forbidden - insufficient permissions
 */
router.post(
  '/',
  authenticate,
  requireRole(UserRole.TENANT_ADMIN, UserRole.TENANT_USER),
  validateRequest(createSituationSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authReq = req as AuthenticatedRequest;
      const data: CreateSituationDTO = req.body;
      
      const situation = await getRepo().create(authReq.user.tenantId, {
        tenantId: authReq.user.tenantId,
        type: data.type,
        title: data.title,
        status: SituationStatus.OPEN,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        metadata: data.metadata || {},
      });
      
      res.status(201).json(situation);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /core/v1/situations:
 *   get:
 *     tags:
 *       - Situations
 *     summary: List situations
 *     description: List situations with optional filtering by type and status
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *         description: Filter by situation type
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [open, closed]
 *         description: Filter by status
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *           default: 50
 *         description: Maximum number of results
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           minimum: 0
 *           default: 0
 *         description: Number of results to skip
 *     responses:
 *       200:
 *         description: List of situations
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Situation'
 *       401:
 *         description: Unauthorized
 */
router.get(
  '/',
  authenticate,
  validateQuery(querySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { type, status, limit, offset } = req.query;

      let result;SituationStatus
      if (type) {
        result = await situationRepo.findByType(authReq.user.tenantId, type as string, {
          limit: limit ? Number(limit) : undefined,
          offset: offset ? Number(offset) : undefined,
        });
      } else if (status) {
        const statusValue = typeof status === 'string' ? status : String(status);
        result = await getRepo().findByStatus(
          authReq.user.tenantId, 
          SituationStatus[statusValue.toUpperCase() as keyof typeof SituationStatus], 
          {
          limit: limit ? Number(limit) : undefined,
          offset: offset ? Number(offset) : undefined,
        });
      } else {
        result = await getRepo().findAll(authReq.user.tenantId, {
          limit: limit ? Number(limit) : undefined,
          offset: offset ? Number(offset) : undefined,
        });
      }

      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @openapi
 * /core/v1/situations/{id}:
 *   get:
 *     tags:
 *       - Situations
 *     summary: Get a specific situation
 *     description: Retrieve a single situation by ID
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Situation ID
 *     responses:
 *       200:
 *         description: Situation found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Situation'
 *       404:
 *         description: Situation not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Unauthorized
 */
router.get('/:id', authenticate, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const situation = await getRepo().findById(authReq.user.tenantId, req.params['id']!);
    if (!situation) {
      res.status(404).json({ error: 'Situation not found' });
      return;
    }
    res.json(situation);
  } catch (error) {
    next(error);
  }
});

/**
 * @openapi
 * /core/v1/situations/{id}:
 *   patch:
 *     tags:
 *       - Situations
 *     summary: Update a situation
 *     description: Update an existing situation's title, description, or metadata
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: Situation ID
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateSituation'
 *     responses:
 *       200:
 *         description: Situation updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Situation'
 *       400:
 *         description: Invalid request data
 *       404:
 *         description: Situation not found
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden - insufficient permissions
 */
router.patch(
  '/:id',
  authenticate,
  requireRole(UserRole.TENANT_ADMIN, UserRole.TENANT_USER),
  validateRequest(updateSituationSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authReq = req as AuthenticatedRequest;
      const data: UpdateSituationDTO = req.body;
      const situation = await getRepo().update(authReq.user.tenantId, req.params['id']!, data);
      if (!situation) {
        res.status(404).json({ error: 'Situation not found' });
        return;
      }
      res.json(situation);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
