/**
 * Event Types and Schemas for Aivio Core Event Bus
 * 
 * All events follow a consistent structure with:
 * - eventType: Namespaced event identifier (e.g., "core.situation.created")
 * - eventId: Unique event identifier
 * - tenantId: Tenant isolation
 * - timestamp: ISO 8601 timestamp
 * - data: Event-specific payload
 */

export enum EventType {
  // Situation events
  SITUATION_CREATED = 'core.situation.created',
  SITUATION_UPDATED = 'core.situation.updated',
  SITUATION_CLOSED = 'core.situation.closed',
  
  // Observation events
  OBSERVATION_CREATED = 'core.observation.created',
  
  // Decision events
  DECISION_CREATED = 'core.decision.created',
  
  // Agent run events
  AGENT_RUN_STARTED = 'core.agentrun.started',
  AGENT_RUN_COMPLETED = 'core.agentrun.completed',
  AGENT_RUN_FAILED = 'core.agentrun.failed',
}

/**
 * Base event structure that all events extend
 */
export interface BaseEvent {
  eventType: EventType;
  eventId: string;
  tenantId: string;
  timestamp: string; // ISO 8601
  correlationId?: string; // For tracing related events
}

/**
 * Situation lifecycle events
 */
export interface SituationCreatedEvent extends BaseEvent {
  eventType: EventType.SITUATION_CREATED;
  data: {
    situationId: string;
    type: string;
    title: string;
    status: string;
    metadata?: Record<string, any>;
  };
}

export interface SituationUpdatedEvent extends BaseEvent {
  eventType: EventType.SITUATION_UPDATED;
  data: {
    situationId: string;
    changes: {
      title?: string;
      description?: string;
      metadata?: Record<string, any>;
    };
  };
}

export interface SituationClosedEvent extends BaseEvent {
  eventType: EventType.SITUATION_CLOSED;
  data: {
    situationId: string;
    reason?: string;
  };
}

/**
 * Observation events
 */
export interface ObservationCreatedEvent extends BaseEvent {
  eventType: EventType.OBSERVATION_CREATED;
  data: {
    observationId: string;
    situationId: string;
    type: string;
    content: Record<string, any>;
    source?: string;
  };
}

/**
 * Decision events
 */
export interface DecisionCreatedEvent extends BaseEvent {
  eventType: EventType.DECISION_CREATED;
  data: {
    decisionId: string;
    situationId: string;
    type: string;
    outcome: Record<string, any>;
    reasoning?: string;
    confidence?: number;
    madeBy?: string;
  };
}

/**
 * Agent run events
 */
export interface AgentRunStartedEvent extends BaseEvent {
  eventType: EventType.AGENT_RUN_STARTED;
  data: {
    agentRunId: string;
    situationId: string;
    agentType: string;
    input?: Record<string, any>;
  };
}

export interface AgentRunCompletedEvent extends BaseEvent {
  eventType: EventType.AGENT_RUN_COMPLETED;
  data: {
    agentRunId: string;
    situationId: string;
    agentType: string;
    output: Record<string, any>;
    duration?: number; // milliseconds
  };
}

export interface AgentRunFailedEvent extends BaseEvent {
  eventType: EventType.AGENT_RUN_FAILED;
  data: {
    agentRunId: string;
    situationId: string;
    agentType: string;
    error: string;
    duration?: number; // milliseconds
  };
}

/**
 * Union type of all possible events
 */
export type AivioEvent =
  | SituationCreatedEvent
  | SituationUpdatedEvent
  | SituationClosedEvent
  | ObservationCreatedEvent
  | DecisionCreatedEvent
  | AgentRunStartedEvent
  | AgentRunCompletedEvent
  | AgentRunFailedEvent;
