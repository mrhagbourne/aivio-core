/**
 * Aivio Core - Domain Models
 * 
 * These are the fundamental, domain-agnostic entities that power any vertical.
 * They represent the core primitives for decision support systems.
 */

// Core entities
export * from './Situation';
export * from './Observation';
export * from './Decision';
export * from './AgentRun';

// Re-export commonly used types for convenience
export type {
  Situation,
  CreateSituationDTO,
  UpdateSituationDTO,
} from './Situation';

export type {
  Observation,
  CreateObservationDTO,
} from './Observation';

export type {
  Decision,
  CreateDecisionDTO,
} from './Decision';

export type {
  AgentRun,
  CreateAgentRunDTO,
  UpdateAgentRunDTO,
} from './AgentRun';

export {
  SituationStatus,
  SituationSchema,
} from './Situation';

export {
  ObservationSourceType,
  ObservationSchema,
} from './Observation';

export {
  DecisionSchema,
} from './Decision';

export {
  AgentRunStatus,
  AgentRunSchema,
} from './AgentRun';
