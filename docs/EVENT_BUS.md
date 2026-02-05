# Event Bus Implementation

## Overview

Aivio Core uses Google Cloud Pub/Sub for event-driven architecture. Domain events are published when significant actions occur (situations created, observations added, decisions made, agents complete), allowing:

- **Vertical applications** to react to core events
- **Internal agents** to process data asynchronously
- **External systems** to integrate via event streams
- **Audit trails** and analytics pipelines

## Architecture

```
┌─────────────────┐
│  Aivio Core API │
│                 │
│  ┌───────────┐  │      ┌─────────────────────┐
│  │Repository │──┼─────→│  EventPublisher     │
│  └───────────┘  │      │  ┌──────────────┐   │
│                 │      │  │ Pub/Sub Topic│   │
└─────────────────┘      │  └──────┬───────┘   │
                         └─────────┼───────────┘
                                   │
                  ┌────────────────┼────────────────┐
                  │                │                │
         ┌────────▼─────┐  ┌──────▼───────┐  ┌────▼──────┐
         │  Vertical    │  │ Internal     │  │ External  │
         │  Application │  │ Agent System │  │ Analytics │
         │  (Shipping)  │  │              │  │           │
         └──────────────┘  └──────────────┘  └───────────┘
```

## Event Types

### Situation Events
- `core.situation.created` - New situation created
- `core.situation.updated` - Situation modified
- `core.situation.closed` - Situation resolved/closed

### Observation Events
- `core.observation.created` - New observation added to situation

### Decision Events
- `core.decision.created` - Decision recorded

### Agent Run Events
- `core.agentrun.started` - Agent execution began
- `core.agentrun.completed` - Agent finished successfully
- `core.agentrun.failed` - Agent execution failed

## Event Schema

All events follow this structure:

```typescript
interface BaseEvent {
  eventType: EventType;         // e.g., "core.situation.created"
  eventId: string;              // Unique event identifier (UUID)
  tenantId: string;             // Tenant isolation
  timestamp: string;            // ISO 8601
  correlationId?: string;       // For tracing related events
  data: {                       // Event-specific payload
    // ... varies by event type
  };
}
```

### Example: Situation Created Event

```json
{
  "eventType": "core.situation.created",
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "tenantId": "tenant_abc123",
  "timestamp": "2026-02-05T15:30:00.000Z",
  "data": {
    "situationId": "sit_xyz789",
    "type": "vessel-delay",
    "title": "MV Atlantic delayed at port",
    "status": "open",
    "metadata": {
      "vesselName": "MV Atlantic",
      "port": "Singapore"
    }
  }
}
```

## Configuration

### Environment Variables

```bash
# Enable/disable event publishing
PUBSUB_ENABLED=true

# Pub/Sub topic name
PUBSUB_TOPIC=aivio-core-events

# Pub/Sub subscription name (for consumers)
PUBSUB_SUBSCRIPTION=aivio-core-events-sub

# For local development with emulator
PUBSUB_EMULATOR_HOST=localhost:8085
```

### Development Mode

By default, `PUBSUB_ENABLED=false` to simplify local development. Events are logged but not published. Set to `true` when testing event-driven features.

## Publishing Events

Events are automatically published by repositories when entities are created or updated:

```typescript
// Situation repository automatically publishes event
const situation = await situationRepo.create(tenantId, {
  type: 'vessel-delay',
  title: 'MV Atlantic delayed',
  // ...
});
// → core.situation.created event published
```

### Manual Event Publishing

If you need to publish custom events:

```typescript
import { getEventPublisher } from './events/EventPublisher';

const publisher = getEventPublisher();

const event = publisher.createSituationCreatedEvent(
  tenantId,
  situationId,
  { type, title, status, metadata }
);

await publisher.publish(event);
```

## Consuming Events

### Setting Up a Consumer

```typescript
import { getEventConsumer } from './events/EventConsumer';
import { EventType } from './events/EventTypes';

const consumer = getEventConsumer();

// Register handler for specific event type
consumer.on(EventType.OBSERVATION_CREATED, async (event) => {
  console.log('New observation:', event.data.observationId);
  
  // Trigger agent analysis, send notification, etc.
  await triggerAnalysisAgent(event.data.situationId);
});

// Start consuming from subscription
await consumer.start('aivio-core-events-sub');
```

### Vertical Application Consumption

Vertical applications should create their own Pub/Sub subscriptions with filters:

```typescript
// In aivio-shipping project
const subscription = pubsub
  .topic('aivio-core-events')
  .subscription('shipping-events-sub', {
    filter: 'attributes.tenantId = "shipping-tenant-123"',
  });

subscription.on('message', (message) => {
  const event = JSON.parse(message.data.toString());
  
  if (event.eventType === 'core.situation.created') {
    // Update shipping dashboard
    updateDashboard(event.data);
  }
  
  message.ack();
});
```

## Google Cloud Pub/Sub Setup

### 1. Create Topic

```bash
gcloud pubsub topics create aivio-core-events \
  --project=aivio-core
```

### 2. Create Subscription(s)

```bash
# Core system subscription (for internal agents)
gcloud pubsub subscriptions create aivio-core-events-sub \
  --topic=aivio-core-events \
  --ack-deadline=60 \
  --message-retention-duration=7d

# Vertical application subscription (with tenant filter)
gcloud pubsub subscriptions create shipping-events-sub \
  --topic=aivio-core-events \
  --filter='attributes.tenantId="tenant_shipping_123"' \
  --ack-deadline=60
```

### 3. Grant Permissions

```bash
# Publisher role for core API service account
gcloud pubsub topics add-iam-policy-binding aivio-core-events \
  --member=serviceAccount:aivio-core@appspot.gserviceaccount.com \
  --role=roles/pubsub.publisher

# Subscriber role for consumer services
gcloud pubsub subscriptions add-iam-policy-binding aivio-core-events-sub \
  --member=serviceAccount:aivio-core@appspot.gserviceaccount.com \
  --role=roles/pubsub.subscriber
```

## Local Development with Emulator

### 1. Install Pub/Sub Emulator

```bash
gcloud components install pubsub-emulator
```

### 2. Start Emulator

```bash
gcloud beta emulators pubsub start --project=aivio-core
```

### 3. Configure Environment

```bash
export PUBSUB_EMULATOR_HOST=localhost:8085
export PUBSUB_ENABLED=true
```

### 4. Create Test Topics/Subscriptions

```bash
# Use Python script or gcloud commands with emulator
python tools/setup-local-pubsub.py
```

## Event Filtering and Routing

Pub/Sub messages include attributes for filtering:

| Attribute | Description | Example |
|-----------|-------------|---------|
| `eventType` | Event type identifier | `core.situation.created` |
| `tenantId` | Tenant isolation | `tenant_abc123` |
| `eventId` | Unique event ID | UUID |
| `timestamp` | Event timestamp | ISO 8601 |
| `correlationId` | Trace related events | UUID (optional) |

### Filter Examples

```bash
# Only situation events
attributes.eventType LIKE "core.situation.%"

# Specific tenant
attributes.tenantId = "tenant_abc123"

# Combine filters
attributes.tenantId = "tenant_abc123" AND attributes.eventType = "core.observation.created"
```

## Error Handling

### Publisher Failures

Event publishing failures are logged but **do not fail** the primary operation:

```typescript
try {
  await publisher.publish(event);
} catch (error) {
  // Logged but operation continues
  console.error('Failed to publish event:', error);
}
```

This ensures that Pub/Sub issues don't break core functionality.

### Consumer Failures

- Individual handler failures are logged and don't affect other handlers
- Message is NACKed if any error occurs, triggering retry
- Dead-letter topics can be configured for persistent failures

```typescript
// Subscription with dead-letter policy
gcloud pubsub subscriptions create aivio-core-events-sub \
  --topic=aivio-core-events \
  --dead-letter-topic=aivio-core-events-dead-letter \
  --max-delivery-attempts=5
```

## Monitoring and Observability

### Metrics to Track

- **Publish success rate**: % of events successfully published
- **Consumer lag**: Messages waiting to be processed
- **Handler execution time**: Performance of event handlers
- **Error rates**: Failed publications/consumptions

### Logging

Events are automatically logged:

```json
{
  "level": "info",
  "message": "Event published",
  "eventType": "core.situation.created",
  "eventId": "550e8400-e29b-41d4-a716-446655440000",
  "tenantId": "tenant_abc123",
  "messageId": "1234567890"
}
```

## Best Practices

1. **Idempotency**: Consumers should handle duplicate events gracefully
2. **Payload Size**: Keep event payloads small (<10 MB)
3. **Correlation IDs**: Use for tracing related events across systems
4. **Tenant Filtering**: Always filter subscriptions by tenantId for security
5. **Retry Logic**: Configure appropriate retry and dead-letter policies
6. **Schema Evolution**: Add new fields, don't remove existing ones

## Example: Agent Triggered by Observation

```typescript
// Register agent to react to new observations
consumer.on(EventType.OBSERVATION_CREATED, async (event) => {
  const { situationId, observationId, type } = event.data;
  
  // Only process certain observation types
  if (type === 'EMAIL' || type === 'API') {
    // Create agent run
    const agentRun = await agentRunRepo.create(event.tenantId, {
      tenantId: event.tenantId,
      situationId,
      agentType: 'risk-analyzer',
      inputJson: { observationId },
      // ...
    });
    
    // Execute agent (this will publish agentrun.started event)
    await executeAgent(agentRun);
  }
});
```

## Testing Events

### Unit Testing

Mock the event publisher:

```typescript
jest.mock('./events/EventPublisher', () => ({
  getEventPublisher: () => ({
    publish: jest.fn(),
    createSituationCreatedEvent: jest.fn(),
  }),
}));
```

### Integration Testing

Use emulator for end-to-end tests:

```typescript
beforeAll(async () => {
  process.env.PUBSUB_ENABLED = 'true';
  process.env.PUBSUB_EMULATOR_HOST = 'localhost:8085';
  
  // Create test topic/subscription
  await setupTestPubSub();
});
```

## Next Steps

- Configure Pub/Sub topic and subscriptions in Google Cloud
- Implement domain-specific agents that consume events
- Set up monitoring dashboards for event metrics
- Create vertical application event consumers
