import { PubSub, Topic } from '@google-cloud/pubsub';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';
import { AivioEvent, EventType } from './EventTypes';

/**
 * Event Publisher Service
 * 
 * Publishes domain events to Google Cloud Pub/Sub for consumption
 * by external systems, vertical applications, and internal agents.
 * 
 * Topic naming convention: aivio-core-events
 * Events are published with attributes for filtering (eventType, tenantId)
 */
export class EventPublisher {
  private pubsub!: PubSub | null;
  private topic!: Topic | null;
  private enabled: boolean;

  constructor() {
    this.enabled = process.env['PUBSUB_ENABLED'] === 'true';
    this.pubsub = null;
    this.topic = null;
    
    if (this.enabled) {
      const projectId = process.env['FIREBASE_PROJECT_ID'];
      if (!projectId) {
        throw new Error('FIREBASE_PROJECT_ID is required when PUBSUB_ENABLED=true');
      }

      this.pubsub = new PubSub({
        projectId,
        keyFilename: process.env['GOOGLE_APPLICATION_CREDENTIALS'],
      });

      const topicName = process.env['PUBSUB_TOPIC'] || 'aivio-core-events';
      this.topic = this.pubsub.topic(topicName);

      logger.info('Event Publisher initialized', {
        projectId,
        topicName,
      });
    } else {
      logger.info('Event Publisher disabled (PUBSUB_ENABLED not set to true)');
    }
  }

  /**
   * Publish an event to Pub/Sub
   * 
   * @param event - The event to publish
   * @returns Message ID from Pub/Sub
   */
  async publish(event: AivioEvent): Promise<string | null> {
    if (!this.enabled) {
      logger.debug('Event publishing skipped (disabled)', { eventType: event.eventType });
      return null;
    }

    try {
      const messageData = Buffer.from(JSON.stringify(event));
      
      // Add attributes for Pub/Sub filtering/routing
      const attributes: Record<string, string> = {
        eventType: event.eventType,
        tenantId: event.tenantId,
        eventId: event.eventId,
        timestamp: event.timestamp,
      };

      if (event.correlationId) {
        attributes['correlationId'] = event.correlationId;
      }

      if (!this.topic) {
        throw new Error('Topic not initialized');
      }

      const messageId = await this.topic.publishMessage({
        data: messageData,
        attributes,
      });

      logger.info('Event published', {
        eventType: event.eventType,
        eventId: event.eventId,
        tenantId: event.tenantId,
        messageId,
      });

      return messageId;
    } catch (error) {
      logger.error('Failed to publish event', {
        eventType: event.eventType,
        eventId: event.eventId,
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  /**
   * Create a situation created event
   */
  createSituationCreatedEvent(
    tenantId: string,
    situationId: string,
    data: { type: string; title: string; status: string; metadata?: Record<string, any> },
    correlationId?: string
  ): AivioEvent {
    return {
      eventType: EventType.SITUATION_CREATED,
      eventId: uuidv4(),
      tenantId,
      timestamp: new Date().toISOString(),
      correlationId,
      data: {
        situationId,
        ...data,
      },
    };
  }

  /**
   * Create an observation created event
   */
  createObservationCreatedEvent(
    tenantId: string,
    observationId: string,
    situationId: string,
    data: { type: string; content: Record<string, any>; source?: string },
    correlationId?: string
  ): AivioEvent {
    return {
      eventType: EventType.OBSERVATION_CREATED,
      eventId: uuidv4(),
      tenantId,
      timestamp: new Date().toISOString(),
      correlationId,
      data: {
        observationId,
        situationId,
        ...data,
      },
    };
  }

  /**
   * Create a decision created event
   */
  createDecisionCreatedEvent(
    tenantId: string,
    decisionId: string,
    situationId: string,
    data: {
      type: string;
      outcome: Record<string, any>;
      reasoning?: string;
      confidence?: number;
      madeBy?: string;
    },
    correlationId?: string
  ): AivioEvent {
    return {
      eventType: EventType.DECISION_CREATED,
      eventId: uuidv4(),
      tenantId,
      timestamp: new Date().toISOString(),
      correlationId,
      data: {
        decisionId,
        situationId,
        ...data,
      },
    };
  }

  /**
   * Create an agent run started event
   */
  createAgentRunStartedEvent(
    tenantId: string,
    agentRunId: string,
    situationId: string,
    data: { agentType: string; input?: Record<string, any> },
    correlationId?: string
  ): AivioEvent {
    return {
      eventType: EventType.AGENT_RUN_STARTED,
      eventId: uuidv4(),
      tenantId,
      timestamp: new Date().toISOString(),
      correlationId,
      data: {
        agentRunId,
        situationId,
        ...data,
      },
    };
  }

  /**
   * Create an agent run completed event
   */
  createAgentRunCompletedEvent(
    tenantId: string,
    agentRunId: string,
    situationId: string,
    data: { agentType: string; output: Record<string, any>; duration?: number },
    correlationId?: string
  ): AivioEvent {
    return {
      eventType: EventType.AGENT_RUN_COMPLETED,
      eventId: uuidv4(),
      tenantId,
      timestamp: new Date().toISOString(),
      correlationId,
      data: {
        agentRunId,
        situationId,
        ...data,
      },
    };
  }

  /**
   * Create an agent run failed event
   */
  createAgentRunFailedEvent(
    tenantId: string,
    agentRunId: string,
    situationId: string,
    data: { agentType: string; error: string; duration?: number },
    correlationId?: string
  ): AivioEvent {
    return {
      eventType: EventType.AGENT_RUN_FAILED,
      eventId: uuidv4(),
      tenantId,
      timestamp: new Date().toISOString(),
      correlationId,
      data: {
        agentRunId,
        situationId,
        ...data,
      },
    };
  }

  /**
   * Gracefully shutdown the publisher
   */
  async close(): Promise<void> {
    if (this.enabled && this.pubsub) {
      await this.pubsub.close();
      logger.info('Event Publisher closed');
    }
  }
}

// Singleton instance
let publisherInstance: EventPublisher | null = null;

export function getEventPublisher(): EventPublisher {
  if (!publisherInstance) {
    publisherInstance = new EventPublisher();
  }
  return publisherInstance;
}
