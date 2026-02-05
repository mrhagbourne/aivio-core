import { z } from 'zod';

/**
 * Situation Status
 * Represents the lifecycle state of a decision context
 */
export enum SituationStatus {
  OPEN = 'open',
  CLOSED = 'closed',
}

/**
 * Situation Schema (Zod validation)
 */
export const SituationSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  type: z.string(),
  title: z.string().min(1).max(500),
  status: z.nativeEnum(SituationStatus),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  metadata: z.record(z.unknown()).optional().default({}),
});

/**
 * Situation Entity
 * 
 * A durable container representing "an ongoing decision context".
 * Domain-agnostic - can represent any type of decision situation.
 * 
 * Examples:
 * - Insurance: type="claim_processing"
 * - Maritime: type="vessel_inspection" 
 * - Shipping: type="shipping_desk"
 * - Generic: type="project", type="case", type="workflow"
 */
export interface Situation {
  /** Unique identifier */
  id: string;
  
  /** Tenant isolation - all data is scoped to a tenant */
  tenantId: string;
  
  /** Domain-specific type identifier (e.g., "shipping_desk", "claim_processing") */
  type: string;
  
  /** Human-readable title */
  title: string;
  
  /** Current status */
  status: SituationStatus;
  
  /** Creation timestamp (ISO-8601) */
  createdAt: string;
  
  /** Last update timestamp (ISO-8601) */
  updatedAt: string;
  
  /** Flexible metadata for domain-specific extensions */
  metadata: Record<string, unknown>;
}

/**
 * Create Situation DTO
 */
export interface CreateSituationDTO {
  tenantId: string;
  type: string;
  title: string;
  metadata?: Record<string, unknown>;
}

/**
 * Update Situation DTO
 */
export interface UpdateSituationDTO {
  title?: string;
  status?: SituationStatus;
  metadata?: Record<string, unknown>;
}

/**
 * Situation type to CreateSituationDTO
 */
export type SituationInput = Omit<Situation, 'id' | 'createdAt' | 'updatedAt' | 'status'>;
