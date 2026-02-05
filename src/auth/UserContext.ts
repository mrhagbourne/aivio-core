/**
 * Domain-agnostic user roles for RBAC
 * 
 * Verticals should map their domain-specific roles to these:
 * Example (Shipping):
 *   BROKER_ADMIN → TENANT_ADMIN
 *   BROKER_USER → TENANT_USER  
 *   OWNER_VIEWER → EXTERNAL_VIEWER
 *   CHARTERER_VIEWER → EXTERNAL_VIEWER
 * 
 * Example (Insurance):
 *   ADJUSTER_ADMIN → TENANT_ADMIN
 *   ADJUSTER_USER → TENANT_USER
 *   CLAIMANT_VIEWER → EXTERNAL_VIEWER
 */
export enum UserRole {
  /** Full admin access to tenant resources */
  TENANT_ADMIN = 'TENANT_ADMIN',
  
  /** Can create and modify tenant resources */
  TENANT_USER = 'TENANT_USER',
  
  /** Read-only access to assigned resources (external party) */
  EXTERNAL_VIEWER = 'EXTERNAL_VIEWER',
  
  /** System-level role for service accounts */
  SYSTEM = 'SYSTEM',
}

/**
 * User context extracted from Firebase token
 */
export interface UserContext {
  uid: string;          // Firebase user ID
  userId: string;       // Alias for uid (for compatibility)
  tenantId: string;
  roles: UserRole[];
  email?: string;
  name?: string;
}

/**
 * Check if user has any of the specified roles
 */
export function hasRole(context: UserContext, ...roles: UserRole[]): boolean {
  return roles.some((role) => context.roles.includes(role));
}

/**
 * Check if user can modify resources (admin or user)
 */
export function canModify(context: UserContext): boolean {
  return hasRole(context, UserRole.TENANT_ADMIN, UserRole.TENANT_USER);
}

/**
 * Check if user is tenant admin
 */
export function isAdmin(context: UserContext): boolean {
  return hasRole(context, UserRole.TENANT_ADMIN);
}

/**
 * Check if user is external viewer (read-only)
 */
export function isExternalViewer(context: UserContext): boolean {
  return hasRole(context, UserRole.EXTERNAL_VIEWER);
}
