import { Router } from 'express';
import userRoutes from './user.routes';
import usersRoutes from './users.routes';
import situationsRoutes from './situations.routes';
import observationsRoutes from './observations.routes';
import decisionsRoutes from './decisions.routes';
import agentRunsRoutes from './agent-runs.routes';

const router = Router();

// Mount v1 routes
router.use('/user', userRoutes);
router.use('/users', usersRoutes);
router.use('/situations', situationsRoutes);
router.use('/observations', observationsRoutes);
router.use('/decisions', decisionsRoutes);
router.use('/agent-runs', agentRunsRoutes);

export default router;
