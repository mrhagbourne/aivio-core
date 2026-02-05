import { Request, Response, NextFunction } from 'express';
import { getFirebaseAdmin } from '../config/firebase';
import { UserContext, UserRole } from '../auth/UserContext';
import { AppError } from '../middleware/errorHandler';
import { logger } from '../utils/logger';

/**
 * Extended Express Request with user context
 */
export interface AuthenticatedRequest extends Request {
  user: UserContext;
}

/**
 * Authentication middleware
 * Verifies Firebase ID token and extracts user context
 */
export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Extract token from Authorization header
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'Missing or invalid authorization header');
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Verify token with Firebase
    const admin = getFirebaseAdmin();
    const decodedToken = await admin.auth().verifyIdToken(token);

    // Extract user context from token custom claims
    const customClaims = decodedToken as any;
    
    const userContext: UserContext = {
      uid: decodedToken.uid,
      userId: decodedToken.uid, // Alias for compatibility
      tenantId: customClaims.tenantId || '',
      roles: customClaims.roles || [],
      email: decodedToken.email,
      name: decodedToken['name'] as string | undefined,
    };

    // Validate required fields
    if (!userContext.tenantId) {
      throw new AppError(403, 'User not assigned to a tenant');
    }

    if (!userContext.roles || userContext.roles.length === 0) {
      throw new AppError(403, 'User has no assigned roles');
    }

    // Attach user context to request
    (req as AuthenticatedRequest).user = userContext;

    logger.debug('User authenticated', {
      userId: userContext.userId,
      tenantId: userContext.tenantId,
      roles: userContext.roles,
    });

    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
    } else {
      logger.error('Authentication error', { error });
      next(new AppError(401, 'Invalid or expired token'));
    }
  }
}

/**
 * Role-based authorization middleware factory
 * Usage: requireRole(UserRole.BROKER_ADMIN, UserRole.BROKER_USER)
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = (req as AuthenticatedRequest).user;

    if (!user) {
      next(new AppError(401, 'Authentication required'));
      return;
    }

    const hasRequiredRole = allowedRoles.some((role) => user.roles.includes(role));

    if (!hasRequiredRole) {
      logger.warn('Authorization failed', {
        userId: user.userId,
        requiredRoles: allowedRoles,
        userRoles: user.roles,
      });
      next(new AppError(403, 'Insufficient permissions'));
      return;
    }

    next();
  };
}

/**
 * Tenant isolation middleware
 * Ensures user can only access data from their tenant
 */
export function enforceTenantIsolation(req: Request, _res: Response, next: NextFunction): void {
  const user = (req as AuthenticatedRequest).user;
  const tenantIdFromPath = req.params['tenantId'];

  if (tenantIdFromPath && tenantIdFromPath !== user.tenantId) {
    logger.warn('Tenant isolation violation attempt', {
      userId: user.userId,
      userTenantId: user.tenantId,
      requestedTenantId: tenantIdFromPath,
    });
    next(new AppError(403, 'Access denied to requested tenant'));
    return;
  }

  next();
}
