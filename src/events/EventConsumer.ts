import { PubSub, Message, Subscription } from '@google-cloud/pubsub';
import { logger } from '../utils/logger';
import { AivioEvent, EventType } from './EventTypes';

/**
 * Event handler function type
 */
export type EventHandler = (event: AivioEvent) => Promise<void> | void;

/**
 * Event Consumer Service
 * 
 * Subscribes to Google Cloud Pub/Sub and processes events.
 * Useful for:
 * - Internal agents that react to domain events
 * - Background processing (e.g., analytics, notifications)
 * - Cross-service integration
 * 
 * Vertical applications should create their own consumers that
 * subscribe to the same Pub/Sub topic with filters.
 */
export class EventConsumer {
  private pubsub!: PubSub | null;
  private subscription!: Subscription | null;
  private handlers: Map<EventType, EventHandler[]> = new Map();
  private enabled: boolean;

  constructor() {
    this.enabled = process.env['PUBSUB_ENABLED'] === 'true';
    this.pubsub = null;
    this.subscription = null;

    if (this.enabled) {
      const projectId = process.env['FIREBASE_PROJECT_ID'];
      if (!projectId) {
        throw new Error('FIREBASE_PROJECT_ID is required when PUBSUB_ENABLED=true');
      }

      this.pubsub = new PubSub({
        projectId,
        keyFilename: process.env['GOOGLE_APPLICATION_CREDENTIALS'],
      });

      logger.info('Event Consumer initialized', { projectId });
    } else {
      logger.info('Event Consumer disabled (PUBSUB_ENABLED not set to true)');
    }
  }

  /**
   * Register an event handler for a specific event type
   */
  on(eventType: EventType, handler: EventHandler): void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, []);
    }
    this.handlers.get(eventType)!.push(handler);
    logger.info('Event handler registered', { eventType });
  }

  /**
   * Start consuming events from a subscription
   * 
   * @param subscriptionName - Name of the Pub/Sub subscription (e.g., "aivio-core-events-sub")
   */
  async start(subscriptionName: string): Promise<void> {
    if (!this.enabled) {
      logger.info('Event consumer not started (disabled)');
      return;
    }

    if (!this.pubsub) {
      throw new Error('PubSub not initialized');
    }

    this.subscription = this.pubsub.subscription(subscriptionName);

    this.subscription.on('message', async (message: Message) => {
      try {
        await this.handleMessage(message);
        message.ack();
      } catch (error) {
        logger.error('Error processing event message', {
          messageId: message.id,
          error: error instanceof Error ? error.message : String(error),
        });
        // Nack the message to retry later
        message.nack();
      }
    });

    this.subscription.on('error', (error) => {
      logger.error('Subscription error', {
        error: error.message,
      });
    });

    logger.info('Event consumer started', { subscriptionName });
  }

  /**
   * Handle an incoming Pub/Sub message
   */
  private async handleMessage(message: Message): Promise<void> {
    const eventData = message.data.toString();
    const event: AivioEvent = JSON.parse(eventData);

    logger.debug('Received event', {
      eventType: event.eventType,
      eventId: event.eventId,
      tenantId: event.tenantId,
    });

    const handlers = this.handlers.get(event.eventType);
    if (!handlers || handlers.length === 0) {
      logger.debug('No handlers registered for event type', {
        eventType: event.eventType,
      });
      return;
    }

    // Execute all handlers for this event type
    await Promise.all(
      handlers.map(async (handler) => {
        try {
          await handler(event);
        } catch (error) {
          logger.error('Event handler failed', {
            eventType: event.eventType,
            eventId: event.eventId,
            error: error instanceof Error ? error.message : String(error),
          });
          // Continue processing other handlers
        }
      })
    );
  }

  /**
   * Stop consuming events
   */
  async stop(): Promise<void> {
    if (this.subscription) {
      await this.subscription.close();
      logger.info('Event consumer stopped');
    }
    if (this.pubsub) {
      await this.pubsub.close();
    }
  }
}

// Singleton instance
let consumerInstance: EventConsumer | null = null;

export function getEventConsumer(): EventConsumer {
  if (!consumerInstance) {
    consumerInstance = new EventConsumer();
  }
  return consumerInstance;
}
