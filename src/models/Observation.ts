import { z } from 'zod';

/**
 * Observation Source Type
 * Where did this information come from?
 */
export enum ObservationSourceType {
  EMAIL = 'email',
  MANUAL = 'manual',
  API = 'api',
  WEBHOOK = 'webhook',
  FILE_UPLOAD = 'file_upload',
  SYSTEM = 'system',
}

/**
 * Observation Schema (Zod validation)
 */
export const ObservationSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  situationId: z.string().uuid(),
  sourceType: z.nativeEnum(ObservationSourceType),
  sourceRef: z.string(),
  timestamp: z.string().datetime(),
  rawText: z.string(),
  rawPayload: z.record(z.unknown()).optional().default({}),
  attachments: z.array(z.string()).optional().default([]),
  hash: z.string(),
  createdAt: z.string().datetime(),
});

/**
 * Observation Entity
 * 
 * A piece of information that may change a situation.
 * Immutable once created - represents provenance and audit trail.
 * 
 * Examples:
 * - Email received about a claim
 * - Manual note from broker about vessel availability
 * - API webhook with status update
 * - Document uploaded by user
 */
export interface Observation {
  /** Unique identifier */
  id: string;
  
  /** Tenant isolation */
  tenantId: string;
  
  /** Which situation does this observation belong to? */
  situationId: string;
  
  /** Source type */
  sourceType: ObservationSourceType;
  
  /** Reference to original source (email ID, user ID, API endpoint, etc.) */
  sourceRef: string;
  
  /** When was this information captured? (ISO-8601) */
  timestamp: string;
  
  /** Raw text content for AI processing */
  rawText: string;
  
  /** Structured payload (domain-specific or source-specific data) */
  rawPayload: Record<string, unknown>;
  
  /** File attachments (URIs or storage references) */
  attachments: string[];
  
  /** Content hash for deduplication */
  hash: string;
  
  /** When was this observation created in the system? (ISO-8601) */
  createdAt: string;
}

/**
 * Create Observation DTO
 */
export interface CreateObservationDTO {
  tenantId: string;
  situationId: string;
  sourceType: ObservationSourceType;
  sourceRef: string;
  timestamp?: string; // Defaults to now if not provided
  rawText: string;
  rawPayload?: Record<string, unknown>;
  attachments?: string[];
}

/**
 * Observation type without system-generated fields
 */
export type ObservationInput = Omit<Observation, 'id' | 'hash' | 'createdAt'>;
