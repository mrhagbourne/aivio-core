import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authenticate, requireRole, AuthenticatedRequest } from '../../middleware/auth';
import { UserRole } from '../../auth/UserContext';
import { validateRequest } from '../../middleware/validation';
import { getAuth } from 'firebase-admin/auth';

const router = Router();

// Validation schemas
const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  displayName: z.string().optional(),
  roles: z.array(z.enum(['TENANT_ADMIN', 'TENANT_USER', 'EXTERNAL_VIEWER', 'SYSTEM'])),
  tenantId: z.string().optional(), // If not provided, uses authenticated user's tenant
});

const updateUserSchema = z.object({
  displayName: z.string().optional(),
  roles: z.array(z.enum(['TENANT_ADMIN', 'TENANT_USER', 'EXTERNAL_VIEWER', 'SYSTEM'])).optional(),
  disabled: z.boolean().optional(),
});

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

/**
 * @openapi
 * /core/v1/users:
 *   post:
 *     tags:
 *       - User
 *     summary: Create a new user
 *     description: Creates a Firebase Auth user and sets custom claims (tenantId, roles). Only TENANT_ADMIN can create users.
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *               - roles
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 minLength: 8
 *               displayName:
 *                 type: string
 *               roles:
 *                 type: array
 *                 items:
 *                   type: string
 *                   enum: [TENANT_ADMIN, TENANT_USER, EXTERNAL_VIEWER, SYSTEM]
 *               tenantId:
 *                 type: string
 *                 description: Optional - defaults to authenticated user's tenant
 *     responses:
 *       201:
 *         description: User created successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 uid:
 *                   type: string
 *                 email:
 *                   type: string
 *                 tenantId:
 *                   type: string
 *                 roles:
 *                   type: array
 *                   items:
 *                     type: string
 *       400:
 *         description: Invalid request
 *       403:
 *         description: Forbidden - insufficient permissions
 */
router.post(
  '/',
  authenticate,
  requireRole(UserRole.TENANT_ADMIN, UserRole.SYSTEM),
  validateRequest(createUserSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authReq = req as AuthenticatedRequest;
      const { email, password, displayName, roles, tenantId } = req.body;

      // Use authenticated user's tenant if not provided
      const targetTenantId = tenantId || authReq.user.tenantId;

      // TENANT_ADMIN can only create users in their own tenant
      // SYSTEM role can create users in any tenant
      if (!authReq.user.roles.includes(UserRole.SYSTEM)) {
        if (targetTenantId !== authReq.user.tenantId) {
          res.status(403).json({ error: 'Cannot create users in other tenants' });
          return;
        }
      }

      // Create Firebase Auth user
      const auth = getAuth();
      const userRecord = await auth.createUser({
        email,
        password,
        displayName,
        emailVerified: false,
      });

      // Set custom claims (tenantId and roles)
      await auth.setCustomUserClaims(userRecord.uid, {
        tenantId: targetTenantId,
        roles,
      });

      res.status(201).json({
        uid: userRecord.uid,
        email: userRecord.email,
        displayName: userRecord.displayName,
        tenantId: targetTenantId,
        roles,
      });
    } catch (error: any) {
      if (error.code === 'auth/email-already-exists') {
        res.status(400).json({ error: 'Email already exists' });
        return;
      }
      next(error);
    }
  }
);

/**
 * @openapi
 * /core/v1/users/{uid}:
 *   get:
 *     tags:
 *       - User
 *     summary: Get user by UID
 *     description: Retrieves user information including custom claims
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User information
 *       404:
 *         description: User not found
 *       403:
 *         description: Forbidden - can only view users in your tenant
 */
router.get('/:uid', authenticate, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authReq = req as AuthenticatedRequest;
    const uid = req.params['uid'];
    if (!uid) {
      res.status(400).json({ error: 'User ID is required' });
      return;
    }

    const auth = getAuth();
    const userRecord = await auth.getUser(uid);

    // Get custom claims
    const customClaims = userRecord.customClaims || {};
    const userTenantId = customClaims['tenantId'];

    // Users can only view users in their own tenant (unless SYSTEM role)
    if (!authReq.user.roles.includes(UserRole.SYSTEM)) {
      if (userTenantId !== authReq.user.tenantId) {
        res.status(403).json({ error: 'Cannot view users in other tenants' });
        return;
      }
    }

    res.json({
      uid: userRecord.uid,
      email: userRecord.email,
      displayName: userRecord.displayName,
      disabled: userRecord.disabled,
      emailVerified: userRecord.emailVerified,
      tenantId: userTenantId,
      roles: customClaims['roles'] || [],
      metadata: {
        creationTime: userRecord.metadata.creationTime,
        lastSignInTime: userRecord.metadata.lastSignInTime,
      },
    });
  } catch (error: any) {
    if (error.code === 'auth/user-not-found') {
      res.status(404).json({ error: 'User not found' });
      return;
    }
    next(error);
  }
});

/**
 * @openapi
 * /core/v1/users/{uid}:
 *   patch:
 *     tags:
 *       - User
 *     summary: Update user
 *     description: Updates user profile and/or custom claims (roles)
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               displayName:
 *                 type: string
 *               roles:
 *                 type: array
 *                 items:
 *                   type: string
 *               disabled:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: User updated successfully
 *       403:
 *         description: Forbidden
 *       404:
 *         description: User not found
 */
router.patch(
  '/:uid',
  authenticate,
  requireRole(UserRole.TENANT_ADMIN, UserRole.SYSTEM),
  validateRequest(updateUserSchema),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authReq = req as AuthenticatedRequest;
      const uid = req.params['uid'];
      if (!uid) {
        res.status(400).json({ error: 'User ID is required' });
        return;
      }
      const { displayName, roles, disabled } = req.body;

      const auth = getAuth();
      const userRecord = await auth.getUser(uid);

      // Check tenant access
      const customClaims = userRecord.customClaims || {};
      const userTenantId = customClaims['tenantId'];

      if (!authReq.user.roles.includes(UserRole.SYSTEM)) {
        if (userTenantId !== authReq.user.tenantId) {
          res.status(403).json({ error: 'Cannot update users in other tenants' });
          return;
        }
      }

      // Update user profile
      const updateData: any = {};
      if (displayName !== undefined) updateData.displayName = displayName;
      if (disabled !== undefined) updateData.disabled = disabled;

      if (Object.keys(updateData).length > 0) {
        await auth.updateUser(uid, updateData);
      }

      // Update custom claims if roles provided
      if (roles) {
        await auth.setCustomUserClaims(uid, {
          ...customClaims,
          roles,
        });
      }

      // Fetch updated user
      const updatedUser = await auth.getUser(uid);
      const updatedClaims = updatedUser.customClaims || {};

      res.json({
        uid: updatedUser.uid,
        email: updatedUser.email,
        displayName: updatedUser.displayName,
        disabled: updatedUser.disabled,
        tenantId: updatedClaims['tenantId'],
        roles: updatedClaims['roles'] || [],
      });
    } catch (error: any) {
      if (error.code === 'auth/user-not-found') {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      next(error);
    }
  }
);

/**
 * @openapi
 * /core/v1/users/{uid}:
 *   delete:
 *     tags:
 *       - User
 *     summary: Delete user
 *     description: Deletes a user from Firebase Auth
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: uid
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User deleted successfully
 *       403:
 *         description: Forbidden
 *       404:
 *         description: User not found
 */
router.delete(
  '/:uid',
  authenticate,
  requireRole(UserRole.TENANT_ADMIN, UserRole.SYSTEM),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authReq = req as AuthenticatedRequest;
      const uid = req.params['uid'];
      if (!uid) {
        res.status(400).json({ error: 'User ID is required' });
        return;
      }

      const auth = getAuth();
      const userRecord = await auth.getUser(uid);

      // Check tenant access
      const customClaims = userRecord.customClaims || {};
      const userTenantId = customClaims['tenantId'];

      if (!authReq.user.roles.includes(UserRole.SYSTEM)) {
        if (userTenantId !== authReq.user.tenantId) {
          res.status(403).json({ error: 'Cannot delete users in other tenants' });
          return;
        }
      }

      // Prevent self-deletion
      if (uid === authReq.user.uid) {
        res.status(400).json({ error: 'Cannot delete your own account' });
        return;
      }

      await auth.deleteUser(uid);

      res.json({ message: 'User deleted successfully', uid });
    } catch (error: any) {
      if (error.code === 'auth/user-not-found') {
        res.status(404).json({ error: 'User not found' });
        return;
      }
      next(error);
    }
  }
);

export default router;
