# Storage Layer Documentation

## Overview

The storage layer provides Firestore-based data access with strict tenant isolation, type safety, and a clean repository pattern.

---

## Architecture

### Base Repository Pattern

All repositories extend `BaseFirestoreRepository<T>` which provides:
- ✅ Automatic tenant isolation
- ✅ CRUD operations
- ✅ Query building with pagination
- ✅ Type safety
- ✅ Consistent error handling

### Collection Structure

```
firestore/
└── tenants/{tenantId}/
    ├── situations/{situationId}
    ├── observations/{observationId}
    ├── decisions/{decisionId}
    └── agentRuns/{agentRunId}
```

**Key Design Decision**: Tenant ID is part of the path, not just a field. This ensures:
- Physical data isolation
- Efficient queries (no cross-tenant scans)
- Security rules enforcement at collection level
- Clear ownership boundaries

---

## Repositories

### 1. SituationRepository

**Purpose**: Manage decision context containers

**Methods**:
```typescript
// Standard CRUD
create(tenantId, data): Promise<Situation>
findById(tenantId, id): Promise<Situation | null>
findAll(tenantId, options?): Promise<QueryResult<Situation>>
update(tenantId, id, data): Promise<Situation>
delete(tenantId, id): Promise<void>

// Domain-specific
findByType(tenantId, type, options?): Promise<QueryResult<Situation>>
findByStatus(tenantId, status, options?): Promise<QueryResult<Situation>>
close(tenantId, id): Promise<Situation>
reopen(tenantId, id): Promise<Situation>
```

**Usage Example**:
```typescript
import { getFirestore } from '../config/firebase';
import { SituationRepository } from '../storage';

const db = getFirestore();
const repo = new SituationRepository(db);

// Create new situation
const situation = await repo.create('tenant-123', {
  tenantId: 'tenant-123',
  type: 'shipping_desk',
  title: 'Baltic Desk - Feb 2026',
  status: SituationStatus.OPEN,
  metadata: { region: 'baltic' }
});

// Find open situations
const { items } = await repo.findByStatus(
  'tenant-123',
  SituationStatus.OPEN,
  { limit: 10, orderBy: 'updatedAt', orderDirection: 'desc' }
);

// Close situation
await repo.close('tenant-123', situation.id);
```

---

### 2. ObservationRepository

**Purpose**: Store immutable information pieces with provenance

**Methods**:
```typescript
// Standard CRUD
create(tenantId, data): Promise<Observation>
createFromDTO(dto: CreateObservationDTO): Promise<Observation>
findById(tenantId, id): Promise<Observation | null>
findAll(tenantId, options?): Promise<QueryResult<Observation>>

// Domain-specific
findBySituation(tenantId, situationId, options?): Promise<QueryResult<Observation>>
findByHash(tenantId, hash): Promise<Observation | null>
findBySourceType(tenantId, sourceType, options?): Promise<QueryResult<Observation>>
```

**Features**:
- ✅ Automatic content hashing for deduplication
- ✅ Timestamp defaulting
- ✅ Query by date range (`since`, `until`)
- ✅ Filter by source type

**Usage Example**:
```typescript
const repo = new ObservationRepository(db);

// Create from email
const observation = await repo.createFromDTO({
  tenantId: 'tenant-123',
  situationId: 'situation-456',
  sourceType: ObservationSourceType.EMAIL,
  sourceRef: 'email-msg-789',
  rawText: 'MV BALTIC STAR open Hamburg 15-18 Feb',
  rawPayload: {
    from: 'owner@shipping.com',
    subject: 'Vessel availability'
  }
});

// Check for duplicates
const existing = await repo.findByHash('tenant-123', observation.hash);

// Find recent observations for a situation
const { items } = await repo.findBySituation(
  'tenant-123',
  'situation-456',
  {
    since: '2026-02-01T00:00:00Z',
    limit: 20,
    sourceType: ObservationSourceType.EMAIL
  }
);
```

---

### 3. DecisionRepository

**Purpose**: Record human choices with context and reasons

**Methods**:
```typescript
// Standard CRUD
create(tenantId, data): Promise<Decision>
createFromDTO(dto: CreateDecisionDTO): Promise<Decision>
findById(tenantId, id): Promise<Decision | null>
findAll(tenantId, options?): Promise<QueryResult<Decision>>

// Domain-specific
findBySituation(tenantId, situationId, options?): Promise<QueryResult<Decision>>
findByActor(tenantId, actorUserId, options?): Promise<QueryResult<Decision>>
findByContext(tenantId, contextType, contextRef): Promise<QueryResult<Decision>>
```

**Usage Example**:
```typescript
const repo = new DecisionRepository(db);

// Record broker decision
const decision = await repo.createFromDTO({
  tenantId: 'tenant-123',
  situationId: 'situation-456',
  actorUserId: 'user-john',
  contextType: 'match_suggestion',
  contextRef: 'match-xyz-789',
  action: 'accept',
  reasons: ['timing_perfect', 'vessel_fits_cargo'],
  note: 'Good match, will call owner tomorrow'
});

// Find all decisions by a user
const { items } = await repo.findByActor('tenant-123', 'user-john', {
  limit: 50
});

// Find decisions about a specific match
const matchDecisions = await repo.findByContext(
  'tenant-123',
  'match_suggestion',
  'match-xyz-789'
);
```

---

### 4. AgentRunRepository

**Purpose**: Audit trail of AI agent executions

**Methods**:
```typescript
// Standard CRUD
create(tenantId, data): Promise<AgentRun>
createFromDTO(dto: CreateAgentRunDTO): Promise<AgentRun>
findById(tenantId, id): Promise<AgentRun | null>
findAll(tenantId, options?): Promise<QueryResult<AgentRun>>
updateAgentRun(tenantId, id, data: UpdateAgentRunDTO): Promise<AgentRun>

// Domain-specific
findByAgent(tenantId, agentName, options?): Promise<QueryResult<AgentRun>>
findByStatus(tenantId, status, options?): Promise<QueryResult<AgentRun>>
findByInputRef(tenantId, inputRef, options?): Promise<QueryResult<AgentRun>>

// Status updates
updateStatus(tenantId, id, status, completedAt?): Promise<AgentRun>
markRunning(tenantId, id): Promise<AgentRun>
markSuccess(tenantId, id, outputJson): Promise<AgentRun>
markFailed(tenantId, id, errors): Promise<AgentRun>
```

**Usage Example**:
```typescript
const repo = new AgentRunRepository(db);

// Create agent run
const agentRun = await repo.createFromDTO({
  tenantId: 'tenant-123',
  agentName: 'vessel_extractor',
  inputRefs: ['observation-789'],
  trace: { llmProvider: 'gemini' }
});

// Update as running
await repo.markRunning('tenant-123', agentRun.id);

// Mark as success with output
await repo.markSuccess('tenant-123', agentRun.id, {
  vessel: {
    name: 'BALTIC STAR',
    openPosition: 'Hamburg'
  }
});

// Find all runs for an observation
const runs = await repo.findByInputRef('tenant-123', 'observation-789');

// Find failed runs
const failed = await repo.findByStatus('tenant-123', AgentRunStatus.FAILED, {
  limit: 10
});
```

---

## Query Options

All `findAll` methods support pagination and filtering:

```typescript
interface QueryOptions {
  limit?: number;          // Max results
  offset?: number;         // Skip first N
  orderBy?: string;        // Field to sort by
  orderDirection?: 'asc' | 'desc';
  startAfter?: string;     // Cursor pagination
}
```

**Cursor Pagination Example**:
```typescript
// First page
const page1 = await repo.findAll('tenant-123', { limit: 20 });

// Next page using cursor
const page2 = await repo.findAll('tenant-123', {
  limit: 20,
  startAfter: page1.nextCursor
});
```

---

## Tenant Isolation

**Every repository method requires `tenantId` as first parameter**. This ensures:

1. **No accidental cross-tenant queries**
```typescript
// ✅ CORRECT - tenant explicitly provided
await repo.findById('tenant-123', 'situation-456');

// ❌ IMPOSSIBLE - no way to query without tenant
await repo.findById('situation-456'); // Type error!
```

2. **Collection path includes tenant**
```
tenants/{tenantId}/situations/{id}
```

3. **Firestore security rules can enforce at collection level**

---

## Error Handling

Repositories throw standard errors:

```typescript
try {
  const situation = await repo.findById('tenant-123', 'invalid-id');
  if (!situation) {
    // Not found - returns null
  }
} catch (error) {
  // Firestore errors (permissions, network, etc.)
  logger.error('Repository error', { error });
}
```

**Update non-existent document**:
```typescript
try {
  await repo.update('tenant-123', 'invalid-id', { title: 'New' });
} catch (error) {
  // Throws: "Document not found: invalid-id"
}
```

---

## Testing

For testing, use Firestore emulator:

```typescript
import { initializeFirestore, closeFirestore } from '../config/firebase';

beforeAll(async () => {
  process.env['FIRESTORE_EMULATOR_HOST'] = 'localhost:8080';
  await initializeFirestore();
});

afterAll(async () => {
  await closeFirestore();
});

test('create situation', async () => {
  const repo = new SituationRepository(getFirestore());
  const situation = await repo.create('test-tenant', {
    tenantId: 'test-tenant',
    type: 'test',
    title: 'Test Situation',
    status: SituationStatus.OPEN,
    metadata: {}
  });
  
  expect(situation.id).toBeDefined();
  expect(situation.title).toBe('Test Situation');
});
```

---

## Performance Considerations

### Indexes Required

Firestore will automatically create single-field indexes. For composite queries, you'll need:

```
Collection: tenants/{tenantId}/observations
- situationId, timestamp (desc)
- situationId, sourceType, timestamp (desc)

Collection: tenants/{tenantId}/decisions
- situationId, timestamp (desc)
- actorUserId, timestamp (desc)
- contextType, contextRef, timestamp (desc)

Collection: tenants/{tenantId}/agentRuns
- agentName, startedAt (desc)
- status, startedAt (desc)
```

Firestore will prompt you to create these on first query.

### Query Limits

- Default limit if not specified: none (all documents)
- Recommended: Always specify `limit` for user-facing queries
- Maximum practical limit: ~1000 documents per query

---

## Next Steps

1. ✅ Storage layer implemented
2. ⏭️ Create REST API endpoints using these repositories
3. ⏭️ Add authentication middleware to extract `tenantId`
4. ⏭️ Implement Firestore security rules
5. ⏭️ Add integration tests with Firestore emulator

---

## Files

```
src/
├── config/
│   └── firebase.ts              ✅ Firebase Admin SDK setup
└── storage/
    ├── BaseRepository.ts        ✅ Base repository + interfaces
    ├── SituationRepository.ts   ✅ Situation CRUD
    ├── ObservationRepository.ts ✅ Observation CRUD
    ├── DecisionRepository.ts    ✅ Decision CRUD
    ├── AgentRunRepository.ts    ✅ AgentRun CRUD
    └── index.ts                 ✅ Barrel exports
```

---

## Summary

The storage layer provides:
- ✅ Type-safe repository pattern
- ✅ Strict tenant isolation (by design, not convention)
- ✅ Flexible querying with pagination
- ✅ Domain-specific methods for common operations
- ✅ Automatic timestamp management
- ✅ Content hashing for deduplication
- ✅ Clean separation of concerns

Ready for Phase 3: REST API endpoints! 🚀
