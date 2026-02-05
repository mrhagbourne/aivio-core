import { z } from 'zod';

/**
 * Decision Schema (Zod validation)
 */
export const DecisionSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  situationId: z.string().uuid(),
  actorUserId: z.string(),
  contextType: z.string(),
  contextRef: z.string(),
  action: z.string(),
  reasons: z.array(z.string()).optional().default([]),
  note: z.string().optional().default(''),
  timestamp: z.string().datetime(),
});

/**
 * Decision Entity
 * 
 * A human choice taken in context.
 * Records what decision was made, by whom, when, and why.
 * Used for learning user preferences and audit trail.
 * 
 * Examples:
 * - Broker accepts/rejects a match suggestion
 * - Insurance adjuster approves/denies a claim
 * - User marks a task as complete
 * - User archives a case
 */
export interface Decision {
  /** Unique identifier */
  id: string;
  
  /** Tenant isolation */
  tenantId: string;
  
  /** Which situation was this decision made in? */
  situationId: string;
  
  /** Who made this decision? (Firebase UID or user ID) */
  actorUserId: string;
  
  /** What kind of thing was decided upon? (e.g., "match_suggestion", "claim", "task") */
  contextType: string;
  
  /** Reference to the specific object (e.g., match ID, claim ID) */
  contextRef: string;
  
  /** What action was taken? (e.g., "accept", "reject", "approve", "defer") */
  action: string;
  
  /** Why was this decision made? (structured reasons for ML learning) */
  reasons: string[];
  
  /** Optional free-text note */
  note: string;
  
  /** When was this decision made? (ISO-8601) */
  timestamp: string;
}

/**
 * Create Decision DTO
 */
export interface CreateDecisionDTO {
  tenantId: string;
  situationId: string;
  actorUserId: string;
  contextType: string;
  contextRef: string;
  action: string;
  reasons?: string[];
  note?: string;
  timestamp?: string; // Defaults to now if not provided
}

/**
 * Decision type without system-generated fields
 */
export type DecisionInput = Omit<Decision, 'id'>;
