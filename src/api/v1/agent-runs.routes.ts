import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, requireRole, AuthenticatedRequest } from '../../middleware/auth';
import { UserRole } from '../../auth/UserContext';
import { validateRequest, validateQuery } from '../../middleware/validation';
import { AgentRunRepository } from '../../storage/AgentRunRepository';
import { CreateAgentRunDTO, AgentRunStatus } from '../../models/AgentRun';
import { getFirestore } from '../../config/firebase';

const router = Router();

// Lazy-load repository to avoid Firebase initialization at module load
let agentRunRepo: AgentRunRepository;
const getRepo = () => {
  if (!agentRunRepo) {
    agentRunRepo = new AgentRunRepository(getFirestore());
  }
  return agentRunRepo;
};

// Validation schemas
const createAgentRunSchema = z.object({
  agentName: z.string().min(1),
  inputRefs: z.array(z.string().uuid()).optional(),
  inputPayload: z.record(z.any()).optional(),
  metadata: z.record(z.any()).optional(),
});

const querySchema = z.object({
  agentName: z.string().optional(),
  status: z.enum(['pending', 'running', 'success', 'failed', 'partial']).optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
  offset: z.coerce.number().int().nonnegative().optional(),
});

/**
 * POST /core/v1/agent-runs
 * Create a new agent run
 */
router.post(
  '/',
  authenticate,
  requireRole(UserRole.TENANT_ADMIN, UserRole.TENANT_USER),
  validateRequest(createAgentRunSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authReq = req as AuthenticatedRequest;
      const data: CreateAgentRunDTO = req.body;
      
      const agentRun = await getRepo().create(authReq.user.tenantId, {
        tenantId: authReq.user.tenantId,
        situationId: data.situationId,
        agentName: data.agentName,
        inputRefs: data.inputRefs || [],
        inputJson: data.inputJson || {},
        outputJson: {},
        trace: data.trace || {},
        status: AgentRunStatus.PENDING,
        startedAt: new Date().toISOString(),
        completedAt: null,
        errors: [],
      });
      
      res.status(201).json(agentRun);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /core/v1/agent-runs
 * List agent runs with filtering
 */
router.get(
  '/',
  authenticate,
  validateQuery(querySchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { agentName, status, limit, offset } = req.query;

      let result;
      if (agentName) {
        result = await getRepo().findByAgent(authReq.user.tenantId, agentName as string, {
          limit: limit ? Number(limit) : undefined,
          offset: offset ? Number(offset) : undefined,
        });
      } else if (status) {
        result = await getRepo().findByStatus(
          authReq.user.tenantId,
          status as AgentRunStatus,
          {
            limit: limit ? Number(limit) : undefined,
            offset: offset ? Number(offset) : undefined,
          }
        );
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
 * GET /core/v1/agent-runs/:id
 * Get a specific agent run
 */
router.get('/:id', authenticate, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const agentRun = await getRepo().findById(authReq.user.tenantId, req.params['id']!);
    if (!agentRun) {
      res.status(404).json({ error: 'Agent run not found' });
      return;
    }
    res.json(agentRun);
  } catch (error) {
    next(error);
  }
});

export default router;
