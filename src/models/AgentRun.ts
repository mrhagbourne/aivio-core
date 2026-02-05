import { z } from 'zod';

/**
 * Agent Run Status
 */
export enum AgentRunStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  SUCCESS = 'success',
  FAILED = 'failed',
  PARTIAL = 'partial',
}

/**
 * Agent Run Schema (Zod validation)
 */
export const AgentRunSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  situationId: z.string(),
  agentName: z.string(),
  inputRefs: z.array(z.string()),
  inputJson: z.record(z.unknown()).optional().default({}),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime().nullable(),
  status: z.nativeEnum(AgentRunStatus),
  outputJson: z.record(z.unknown()).optional().default({}),
  errors: z.array(z.string()).optional().default([]),
  trace: z.record(z.unknown()).optional().default({}),
});

/**
 * Agent Run Entity
 * 
 * A record of an AI agent execution.
 * Provides full audit trail of what the agent did, with what input, and what output.
 * 
 * Examples:
 * - Email classifier agent extracting structured data
 * - Match scoring agent suggesting opportunities
 * - Document analyzer agent extracting key information
 */
export interface AgentRun {
  /** Unique identifier */
  id: string;
  
  /** Tenant isolation */
  tenantId: string;
  
  /** Situation this agent run is associated with */
  situationId: string;
  
  /** Name/type of agent that ran (e.g., "classifier", "extractor", "matcher") */
  agentName: string;
  
  /** Input references (observation IDs, decision IDs, etc.) */
  inputRefs: string[];
  
  /** Structured input data for the agent */
  inputJson: Record<string, unknown>;
  
  /** When did the agent start? (ISO-8601) */
  startedAt: string;
  
  /** When did the agent complete? Null if still running (ISO-8601) */
  completedAt: string | null;
  
  /** Status of the run */
  status: AgentRunStatus;
  
  /** Structured output from the agent (domain-specific) */
  outputJson: Record<string, unknown>;
  
  /** Any errors that occurred */
  errors: string[];
  
  /** Execution trace (for debugging, token counts, timing, etc.) */
  trace: Record<string, unknown>;
}

/**
 * Create Agent Run DTO
 */
export interface CreateAgentRunDTO {
  tenantId: string;
  situationId: string;
  agentName: string;
  inputRefs: string[];
  inputJson?: Record<string, unknown>;
  trace?: Record<string, unknown>;
}

/**
 * Update Agent Run DTO
 */
export interface UpdateAgentRunDTO {
  status?: AgentRunStatus;
  completedAt?: string;
  outputJson?: Record<string, unknown>;
  errors?: string[];
  trace?: Record<string, unknown>;
}

/**
 * Agent Run type without system-generated fields
 */
export type AgentRunInput = Omit<AgentRun, 'id' | 'startedAt' | 'completedAt' | 'status'>;
