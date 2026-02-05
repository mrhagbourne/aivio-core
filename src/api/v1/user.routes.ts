import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, AuthenticatedRequest } from '../../middleware/auth';

const router = Router();

/**
 * @openapi
 * /core/v1/user/me:
 *   get:
 *     tags:
 *       - User
 *     summary: Get current user context
 *     description: Returns the authenticated user's information including tenantId and roles
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: User information
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/UserInfo'
 *       401:
 *         description: Unauthorized - missing or invalid token
 */
router.get('/me', authenticate, (req: Request, res: Response, next: NextFunction): void => {
  try {
    const user = (req as AuthenticatedRequest).user;
    res.json(user);
  } catch (error) {
    next(error);
  }
});

export default router;
