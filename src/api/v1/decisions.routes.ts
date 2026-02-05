import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, requireRole, AuthenticatedRequest } from '../../middleware/auth';
import { UserRole } from '../../auth/UserContext';
import { validateRequest, validateQuery } from '../../middleware/validation';
import { DecisionRepository } from '../../storage/DecisionRepository';
import { getFirestore } from '../../config/firebase';

const router = Router();

// Lazy-load repository to avoid Firebase initialization at module load
let decisionRepo: DecisionRepository;
const getRepo = () => {
  if (!decisionRepo) {
    decisionRepo = new DecisionRepository(getFirestore());
  }
  return decisionRepo;
};

// Validation schemas
const createDecisionSchema = z.object({
  contextType: z.string().min(1),
  contextRef: z.string().uuid(),
  action: z.string().min(1),
  reasons: z.array(z.string()).optional(),
  metadata: z.record(z.any()).optional(),
});

const querySchema = z.object({
  limit: z.coerce.number().int().positive().max(100).optional(),
  offset: z.coerce.number().int().nonnegative().optional(),
});

/**
 * POST /core/v1/decisions
 * Create a new decision
 */
router.post(
  '/',
  authenticate,
  requireRole(UserRole.TENANT_ADMIN, UserRole.TENANT_USER),
  validateRequest(createDecisionSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authReq = req as AuthenticatedRequest;
      const body = req.body;
      
      const decision = await getRepo().create(authReq.user.tenantId, {
        tenantId: authReq.user.tenantId,
        situationId: body.situationId,
        actorUserId: authReq.user.userId, // Auto-fill from authenticated user
        contextType: body.contextType,
        contextRef: body.contextRef,
        action: body.action,
        reasons: body.reasons || [],
        note: body.note || '',
        timestamp: body.timestamp || new Date().toISOString(),
      });
      
      res.status(201).json(decision);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /core/v1/decisions/situations/:situationId
 * List decisions for a situation
 */
router.get(
  '/situations/:situationId',
  authenticate,
  validateQuery(querySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {['situationId']!
    try {
      const authReq = req as AuthenticatedRequest;
      const { limit, offset } = req.query;

      const result = await getRepo().findBySituation(authReq.user.tenantId, req.params['situationId']!, {
        limit: limit ? Number(limit) : undefined,
        offset: offset ? Number(offset) : undefined,
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
