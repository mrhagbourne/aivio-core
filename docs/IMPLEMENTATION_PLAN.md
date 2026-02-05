# Aivio Core - Implementation Plan

**Project**: Aivio Core REST API Backend
**Started**: February 5, 2026
**Status**: In Progress - Phase 1

---

## Overview

Building a domain-agnostic SaaS backend providing:
- Authentication & Authorization (Firebase)
- Multi-tenancy with RBAC
- AI/LLM agent execution framework
- Audit trail & decision logging
- Event-driven architecture (Pub/Sub)

---

## Implementation Phases

### Phase 1: Foundation & Core Structure ✅ (95% Complete)
**Goal**: Set up project infrastructure and basic REST API framework

#### 1.1 Project Setup
- [x] Create docs folder for documentation
- [x] Initialize Node.js/TypeScript project
- [x] Configure TypeScript, ESLint, Prettier
- [x] Set up package.json with dependencies
- [x] Set up environment variables structure
- [x] Create base Express server with health check
- [x] Set up logging utility (Winston)
- [x] Set up error handling middleware
- [x] Create first integration test
- [ ] Install dependencies (`npm install`)
- [ ] Configure Firebase project connection

#### 1.2 Project Structure
```
aivio-core/
├── docs/                    # Documentation
├── src/
│   ├── api/                # REST API endpoints
│   ├── auth/               # Firebase Auth integration
│   ├── models/             # Core data models
│   ├── storage/            # Firestore DAOs
│   ├── agents/             # Agent execution framework
│   ├── events/             # Pub/Sub producers/consumers
│   ├── middleware/         # Auth, validation, error handling
│   └── utils/              # Shared utilities
├── tests/
│   ├── unit/
│   └── integration/
└── config/                 # Configuration files
```

#### 1.3 Dependencies to Install
- `express` - REST API framework
- `firebase-admin` - Firebase SDK
- `@google-cloud/pubsub` - Event bus
- `@google-cloud/secret-manager` - Secrets management
- `typescript` - Type safety
- `zod` - Schema validation
- `jest` - Testing
- `supertest` - API testing

---

### Phase 2: Authentication & Tenancy 🔒
**Goal**: Secure multi-tenant authentication layer

#### 2.1 Auth Module
- [ ] Firebase Admin SDK initialization
- [ ] ID token verification middleware
- [ ] User context extraction (userId, tenantId, roles)
- [ ] RBAC enforcement utilities

#### 2.2 Tenancy Layer
- [ ] Tenant data model
- [ ] Tenant-scoped query helpers
- [ ] Cross-tenant access guards

#### 2.3 Roles Implementation
- [ ] `BROKER_ADMIN`
- [ ] `BROKER_USER`
- [ ] `OWNER_VIEWER`
- [ ] `CHARTERER_VIEWER`

---

### Phase 3: Core Data Models 📊
**Goal**: Implement domain-agnostic data models

#### 3.1 Situation Model
```typescript
interface Situation {
  id: string;
  tenantId: string;
  type: string;
  title: string;
  status: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, any>;
}
```

#### 3.2 Observation Model
```typescript
interface Observation {
  id: string;
  tenantId: string;
  situationId: string;
  sourceType: 'email' | 'manual' | 'api';
  sourceRef: string;
  timestamp: string;
  rawText: string;
  rawPayload: Record<string, any>;
  attachments: string[];
  hash: string;
  createdAt: string;
}
```

#### 3.3 Decision Model
```typescript
interface Decision {
  id: string;
  tenantId: string;
  situationId: string;
  actorUserId: string;
  contextType: string;
  contextRef: string;
  action: string;
  reasons: string[];
  note: string;
  timestamp: string;
}
```

#### 3.4 AgentRun Model
```typescript
interface AgentRun {
  id: string;
  tenantId: string;
  agentName: string;
  inputRefs: string[];
  startedAt: string;
  completedAt: string | null;
  status: 'success' | 'failed' | 'partial';
  outputJson: Record<string, any>;
  errors: string[];
  trace: Record<string, any>;
}
```

---

### Phase 4: Storage Layer (Firestore) 💾
**Goal**: Implement data access objects with tenant isolation

#### 4.1 Base DAO
- [ ] Generic DAO with CRUD operations
- [ ] Automatic tenant filtering
- [ ] Query builders
- [ ] Transaction support

#### 4.2 Specific DAOs
- [ ] SituationDAO
- [ ] ObservationDAO
- [ ] DecisionDAO
- [ ] AgentRunDAO

#### 4.3 Collections Structure
```
firestore/
├── tenants/{tenantId}/
│   ├── situations/{situationId}
│   ├── observations/{observationId}
│   ├── decisions/{decisionId}
│   └── agentRuns/{agentRunId}
```

---

### Phase 5: Core REST API Endpoints 🌐
**Goal**: Implement `/core/v1` API surface

#### 5.1 User & Tenancy
- [ ] `GET /core/v1/me` - Get current user context

#### 5.2 Situations
- [ ] `POST /core/v1/situations` - Create situation
- [ ] `GET /core/v1/situations` - List situations
- [ ] `GET /core/v1/situations/:id` - Get situation
- [ ] `PATCH /core/v1/situations/:id` - Update situation

#### 5.3 Observations
- [ ] `POST /core/v1/observations` - Create observation
- [ ] `GET /core/v1/situations/:id/observations` - List observations

#### 5.4 Decisions
- [ ] `POST /core/v1/decisions` - Record decision
- [ ] `GET /core/v1/situations/:id/decisions` - List decisions

#### 5.5 Agent Runs
- [ ] `POST /core/v1/agent-runs` - Enqueue agent run
- [ ] `GET /core/v1/agent-runs/:id` - Get agent run status

---

### Phase 6: Event Bus (Pub/Sub) 📡
**Goal**: Implement event-driven architecture

#### 6.1 Event Emitters
- [ ] Core event publisher service
- [ ] Event schema definitions
- [ ] Retry policies

#### 6.2 Event Types
- [ ] `core.observation.created`
- [ ] `core.decision.created`
- [ ] `core.agentrun.completed`

#### 6.3 Event Consumers
- [ ] Generic event handler framework
- [ ] Event routing
- [ ] Error handling & dead letter queue

---

### Phase 7: Agent Execution Framework 🤖
**Goal**: Generic agent runner infrastructure

#### 7.1 Agent Interface
```typescript
interface AgentInput {
  tenantId: string;
  situationId: string;
  context: Record<string, any>;
}

interface AgentOutput {
  agent: string;
  version: string;
  confidence: number;
  data: Record<string, any>;
  evidence: Evidence[];
  warnings: string[];
}

interface Agent {
  name: string;
  version: string;
  execute(input: AgentInput): Promise<AgentOutput>;
}
```

#### 7.2 Agent Orchestration
- [ ] Agent registry
- [ ] Agent execution wrapper
- [ ] JSON schema validation
- [ ] LLM provider integration (abstract)
- [ ] Output validation & sanitization

#### 7.3 LLM Integration
- [ ] Abstract LLM provider interface
- [ ] Gemini provider implementation
- [ ] Token counting & cost tracking
- [ ] Rate limiting

---

### Phase 8: Audit & Security 🔐
**Goal**: Complete audit trail and security enforcement

#### 8.1 Audit Logging
- [ ] Audit entry model
- [ ] Automatic audit logging middleware
- [ ] Query audit trail by entity

#### 8.2 Security Rules
- [ ] Firestore security rules
- [ ] API-level authorization checks
- [ ] Data visibility filters

#### 8.3 Compliance
- [ ] Request/response logging
- [ ] Error tracking
- [ ] Performance monitoring

---

### Phase 9: Testing & Validation ✅
**Goal**: Comprehensive test coverage

#### 9.1 Unit Tests
- [ ] Model validation tests
- [ ] DAO tests (with Firestore emulator)
- [ ] Auth middleware tests
- [ ] Agent framework tests

#### 9.2 Integration Tests
- [ ] End-to-end API tests
- [ ] Event flow tests
- [ ] Multi-tenant isolation tests
- [ ] RBAC enforcement tests

#### 9.3 Test Data
- [ ] Test fixtures
- [ ] Mock LLM responses
- [ ] Tenant test data

---

### Phase 10: Deployment & Operations 🚀
**Goal**: Production-ready deployment

#### 10.1 Cloud Run Deployment
- [ ] Dockerfile
- [ ] Cloud Build configuration
- [ ] Environment configuration
- [ ] Secrets management

#### 10.2 Infrastructure as Code
- [ ] Terraform/Pulumi scripts
- [ ] Firestore indexes
- [ ] Pub/Sub topics & subscriptions
- [ ] IAM roles & permissions

#### 10.3 Monitoring
- [ ] Cloud Logging integration
- [ ] Error reporting
- [ ] Performance metrics
- [ ] Alerting

---

## Success Criteria

### MVP Readiness
- ✅ All core REST endpoints functional
- ✅ Firebase Auth integration working
- ✅ Multi-tenant isolation enforced
- ✅ Event bus operational
- ✅ Agent execution framework functional
- ✅ Audit trail complete
- ✅ 80%+ test coverage
- ✅ API documentation (OpenAPI)

### Non-Functional Requirements
- **Security**: All requests authenticated, tenant-isolated
- **Performance**: < 200ms response time for CRUD operations
- **Scalability**: Stateless design, horizontal scaling
- **Reliability**: Event delivery guarantees, idempotent operations
- **Observability**: Structured logging, tracing, metrics

---

## Current Progress

**Phase**: 1 - Foundation & Core Structure
**Status**: Setting up project structure and documentation
**Next Steps**: 
1. Initialize TypeScript project
2. Set up dependencies
3. Configure Firebase connection
4. Create base project structure

---

## Notes & Decisions

### Technology Choices
- **Language**: TypeScript (type safety, maintainability)
- **Runtime**: Node.js 18+ (LTS)
- **API Framework**: Express (simplicity, ecosystem)
- **Validation**: Zod (schema validation, type inference)
- **Testing**: Jest + Supertest (industry standard)

### Architecture Principles
1. **Domain Agnostic**: No shipping-specific logic in core
2. **Tenant Isolation**: Hard boundary at storage and API level
3. **Event-Driven**: Loose coupling via Pub/Sub
4. **API-First**: REST API as primary interface
5. **Security by Default**: Auth required, principle of least privilege

---

## Reference Documents
- [Functional Specification](../aivio_shipping_functional_spec_agent_prompts_next.md)
- [API Documentation](./API.md) - To be created
- [Architecture Decision Records](./ADR/) - To be created
