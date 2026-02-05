# Aivio Core Architecture

## Multi-Project Architecture Overview

Aivio is architected as **one core platform + multiple vertical projects** that call the core via REST API.

**IMPORTANT**: All applications (Core API and all vertical apps) share the **same Firebase project** (`aivio-core`) for authentication, but are **separate code projects** (different repos, deployments, tech stacks).

```
┌──────────────────────────────────────────────────────────────┐
│        SHARED: Firebase Project "aivio-core"                 │
│                                                              │
│  Firebase Auth    │  Firestore DB      │  Cloud Pub/Sub    │
│  - All users      │  - Multi-tenant    │  - Event topics   │
│  - Custom claims  │  - Tenant isolation│  - Subscriptions  │
└──────────────────────────────────────────────────────────────┘
          ▲                    ▲                    ▲
          │                    │                    │
    ┌─────┴──────────────┬─────┴──────────────┬─────┴──────┐
    │                    │                    │            │
┌───┴─────────────┐ ┌────┴────────────┐ ┌────┴────────┐ ┌─┴─────┐
│ SHIPPING APP    │ │ INSURANCE APP   │ │ CORE API    │ │ HSE   │
│ (React)         │ │ (React)         │ │ (Node.js)   │ │ APP   │
├─────────────────┤ ├─────────────────┤ ├─────────────┤ ├───────┤
│ Separate repo   │ │ Separate repo   │ │ This repo   │ │ Sep.  │
│ Own deployment  │ │ Own deployment  │ │ REST API    │ │ repo  │
│ shipping.aivio  │ │ insurance.aivio │ │ api.aivio   │ │       │
│                 │ │                 │ │             │ │       │
│ Firebase SDK ───┼─┼─ Firebase SDK ──┼─┼─ Admin SDK ─┤ │ SDK   │
│ (same config)   │ │ (same config)   │ │ (same proj) │ │       │
│                 │ │                 │ │             │ │       │
│ Calls Core API: │ │ Calls Core API: │ │ Validates   │ │ Calls │
│ /situations     │ │ /situations     │ │ tokens from │ │ Core  │
│ /observations   │ │ /observations   │ │ all apps    │ │       │
└─────────────────┘ └─────────────────┘ └─────────────┘ └───────┘

All apps use SAME Firebase config:
  projectId: "aivio-core"
  authDomain: "aivio-core.firebaseapp.com"
```

### Why Separate Code Projects?

1. **Clear Separation**: Core stays 100% domain-agnostic
2. **Independent Scaling**: Each vertical scales based on its load
3. **Parallel Development**: Teams work independently
4. **Business Flexibility**: License/sell verticals separately
5. **Different Tech Stacks**: React, Vue, React Native, etc.

### Why Same Firebase Project?

1. **Token Compatibility**: ID tokens issued by Firebase Auth work with Core API
2. **Custom Claims**: Core API sets tenantId/roles that all apps can read
3. **Single User Database**: Users managed in one place
4. **Simpler Architecture**: No federated identity complexity

### Multi-Tenant via Custom Claims

All tenants (brokers, insurers, etc.) share one Firebase project with isolation via:
- Collection paths: `tenants/{tenantId}/situations`
- Firestore security rules
- Custom claims in JWT tokens

---

## Analysis of Proposed Structure

The suggested structure mixes concerns between core (domain-agnostic) and verticals (domain-specific). Here's how to properly separate them:

---

## ✅ Correct Architecture (Per Functional Spec)

### Layer 1: Aivio Core (Domain-Agnostic)
**Location**: `@aivio/core` or this repository

```
src/
├── models/                          # ✅ Core domain-agnostic models
│   ├── Situation.ts                 # Generic decision context (NOT "Case")
│   ├── Observation.ts               # Information piece
│   ├── Decision.ts                  # Human choice
│   └── AgentRun.ts                  # AI execution record
│
├── auth/                            # ✅ Generic auth/tenancy
│   ├── AuthService.ts
│   ├── TenantService.ts
│   └── RBACService.ts
│
├── storage/                         # ✅ Generic DAOs
│   ├── ISituationRepository.ts      # Interface
│   ├── IObservationRepository.ts
│   ├── IDecisionRepository.ts
│   └── IAgentRunRepository.ts
│
├── agents/                          # ✅ Generic agent framework
│   ├── IAgent.ts                    # Interface
│   ├── AgentExecutor.ts             # Generic runner
│   ├── AgentRegistry.ts
│   └── OutputValidator.ts
│
├── events/                          # ✅ Generic event bus
│   ├── IEventPublisher.ts
│   ├── EventTypes.ts                # core.observation.created, etc.
│   └── EventConsumer.ts
│
└── api/                             # ✅ Generic REST endpoints
    └── v1/
        ├── situations.ts
        ├── observations.ts
        ├── decisions.ts
        └── agent-runs.ts
```

**Key Principle**: NO domain terminology (shipping, insurance, maritime, etc.)

---

### Layer 2: Infrastructure Implementations
**Location**: `@aivio/infrastructure` or within this repo

```
src/
├── storage/
│   ├── firestore/
│   │   ├── FirestoreSituationRepository.ts    # Implements ISituationRepository
│   │   ├── FirestoreObservationRepository.ts
│   │   └── FirestoreDecisionRepository.ts
│   └── sql/
│       └── SQLSituationRepository.ts          # Alternative implementation
│
├── events/
│   ├── pubsub/
│   │   └── PubSubEventPublisher.ts
│   └── kafka/
│       └── KafkaEventPublisher.ts
│
└── ai/
    ├── gemini/
    │   └── GeminiLLMProvider.ts
    └── openai/
        └── OpenAILLMProvider.ts
```

---

### Layer 3: Vertical Extensions (Domain-Specific)
**Location**: Separate repos or monorepo packages

#### Example 1: Insurance Vertical
```
@aivio/verticals-insurance/
├── models/
│   ├── InsuranceClaim.ts            # Extension data model
│   ├── InsurancePolicy.ts
│   └── ClaimAssessment.ts
│
├── agents/
│   ├── ClaimClassifierAgent.ts      # Implements IAgent
│   ├── PolicyExtractorAgent.ts
│   └── FraudDetectionAgent.ts
│
├── api/
│   └── v1/
│       ├── claims.ts                # Domain-specific endpoints
│       └── policies.ts
│
└── InsuranceExtension.ts            # Extension registration

**How it uses Core**:
- Creates Situation with type="claim_processing"
- Observation.rawText = email about claim
- Observation.rawPayload = { claimNumber, policyId, claimAmount }
- Decision = adjuster approves/denies with reasons
- AgentRun = fraud detection agent ran on this claim
```

#### Example 2: Maritime/Shipping Vertical (Your Current Project)
```
@aivio/verticals-shipping/
├── models/
│   ├── VesselOpportunity.ts         # Domain model
│   ├── CargoOpportunity.ts
│   ├── MatchSuggestion.ts
│   └── MarketSignal.ts
│
├── agents/
│   ├── ShippingClassifierAgent.ts   # Implements IAgent
│   ├── VesselExtractorAgent.ts
│   ├── MatcherAgent.ts
│   └── ExplainerAgent.ts
│
├── api/
│   └── v1/
│       ├── board.ts                 # Broker cockpit
│       ├── vessels.ts
│       ├── cargoes.ts
│       └── matches.ts
│
└── ShippingExtension.ts

**How it uses Core**:
- Creates Situation with type="shipping_desk"
- Observation.sourceType = "email", rawText = broker communication
- Observation.rawPayload = { vesselName, openPosition, laycan }
- Decision = broker accepts/rejects match with reasons
- AgentRun = matcher agent scored vessel/cargo pairs
```

#### Example 3: HSE/Compliance Vertical
```
@aivio/verticals-hse/
├── models/
│   ├── Incident.ts
│   ├── Inspection.ts
│   └── ComplianceCheck.ts
│
├── agents/
│   ├── IncidentClassifierAgent.ts
│   └── RiskAssessmentAgent.ts
│
└── HSEExtension.ts

**How it uses Core**:
- Situation.type = "incident_investigation"
- Observation = incident report, witness statement
- Decision = inspector's corrective action choice
```

---

## 🔄 How Verticals Extend Core

### 1. Situation.metadata holds vertical-specific data
```typescript
// Insurance vertical
const situation: Situation = {
  id: "...",
  tenantId: "...",
  type: "claim_processing",
  title: "Auto Claim #12345",
  status: "open",
  metadata: {
    claimNumber: "12345",
    policyId: "POL-789",
    claimType: "auto",
    estimatedValue: 5000
  }
};

// Shipping vertical
const situation: Situation = {
  id: "...",
  tenantId: "...",
  type: "shipping_desk",
  title: "Baltic Desk - Feb 2026",
  status: "open",
  metadata: {
    deskRegion: "baltic",
    activeVessels: 42,
    activeCargoes: 38
  }
};
```

### 2. Observation.rawPayload holds extracted vertical data
```typescript
// After agent extracts shipping info
const observation: Observation = {
  id: "...",
  situationId: "...",
  sourceType: "email",
  rawText: "MV BALTIC STAR open Hamburg 15-18 Feb...",
  rawPayload: {
    // Vertical-specific extracted data
    vessel: {
      name: "BALTIC STAR",
      openPosition: "Hamburg",
      availability: { from: "2026-02-15", to: "2026-02-18" }
    }
  }
};
```

### 3. Vertical-specific domain objects reference Core
```typescript
// Shipping vertical's VesselOpportunity
interface VesselOpportunity {
  id: string;
  tenantId: string;
  vesselName: string;
  openPosition: string;
  availability: DateRange;
  
  // References to Core
  sourceObservationIds: string[];  // Links to Observation IDs
  lastUpdatedByAgentRunId: string; // Links to AgentRun ID
}

// Stored in: tenants/{tenantId}/shipping/vessels/{id}
// NOT in Core's storage
```

### 4. Agents are vertical-specific implementations
```typescript
// Shipping vertical agent
export class VesselExtractorAgent implements IAgent {
  name = "vessel_extractor";
  
  async execute(input: AgentInput): Promise<AgentOutput> {
    // Shipping-specific extraction logic
    const vessel = extractVesselData(input.observation.rawText);
    
    return {
      agent: this.name,
      confidence: 0.95,
      data: { vessel },
      evidence: [...]
    };
  }
}

// Register in shipping vertical, NOT in core
```

---

## ❌ What NOT to Put in Core

### DON'T: Domain-specific entities
```typescript
// ❌ WRONG - in @aivio/core
interface Case { ... }           // Too specific
interface InsuranceClaim { ... } // Domain-specific
interface Vessel { ... }         // Domain-specific
```

### DO: Generic abstractions
```typescript
// ✅ CORRECT - in @aivio/core
interface Situation { ... }      // Generic container
interface Observation { ... }    // Generic information
```

---

## 📊 Comparison Table

| Concern | Suggested Structure | Correct Structure (Per Spec) |
|---------|-------------------|----------------------------|
| **Core Entity** | `Case` | `Situation` (more generic) |
| **Domain Logic** | Mixed in core | Only in vertical packages |
| **Agent Framework** | Core + vertical | Framework in core, implementations in verticals |
| **Storage** | Interfaces in core ✅ | Same ✅ |
| **Extensions** | `IVerticalExtension` ✅ | Same concept ✅ |
🏗️ How Verticals Interact with Core

### Pattern 1: REST API Calls (Recommended)

Each vertical project calls aivio-core's REST API:

```typescript
// In @aivio/shipping vertical
import axios from 'axios';

const coreClient = axios.create({
  baseURL: process.env.AIVIO_CORE_URL, // https://core-api.aivio.com
  headers: { 
    'Authorization': `Bearer ${serviceAccountToken}` 
  }
});

// Shipping creates a Situation when a new fixture needs review
export async function createFixtureForReview(fixture: Fixture) {
  // 1. Save shipping-specific data in shipping database
  await fixtureRepo.save(fixture);
  
  // 2. Create generic Situation in core
  const situation = await coreClient.post('/core/v1/situations', {
    type: 'shipping.fixture.approval',
    title: `Fixture ${fixture.id} requires broker approval`,
    metadata: {
      fixtureId: fixture.id,
      vesselName: fixture.vessel.name,
      cargoDescription: fixture.cargo.description,
      laycanStart: fixture.laycan.start,
      laycanEnd: fixture.laycan.end
    }
  });
  
  // 3. Add initial observation (email content)
  await coreClient.post('/core/v1/observations', {
    situationId: situation.data.id,
    sourceType: 'email',
    sourceRef: fixture.emailId,
    rawText: fixture.emailContent,
    rawPayload: { fixture }
  });
  
  return situation.data;
}

// When broker makes a decision, it gets recorded in core
export async function recordFixtureDecision(situationId: string, action: string) {
  await coreClient.post('/core/v1/decisions', {
    situationId,
    contextType: 'shipping.fixture',
    contextRef: fixture.id,
    action, // 'approve', 'reject', 'negotiate'
    reasons: ['vessel_availability', 'rate_acceptable']
  });
}
```

### Pattern 2: Event-Driven Communication

Verticals subscribe to core events:

```typescript
// Shipping subscribes to core.decision.created
import { PubSub } from '@google-cloud/pubsub';

const pubsub = new PubSub();
const subscription = pubsub.subscription('shipping-decisions');

subscription.on('message', async (message) => {
  const event = JSON.parse(message.data.toString());
  
  if (event.type === 'core.decision.created') {
    const { situationId, action, contextRef } = event.payload;
    
    // Update fixture status based on decision
    if (contextRef.startsWith('fixture-')) {
      const fixtureId = contextRef.replace('fixture-', '');
      await updateFixtureStatus(fixtureId, action);
    }
  }
  
  message.ack();
});
```

### Pattern 3: Shared TypeScript Types (Optional)

Create a shared package for type safety:

```typescript
// @aivio/shared-types
export interface CoreAPIClient {
  situations: {
    create(data: CreateSituationDTO): Promise<Situation>;
    get(id: string): Promise<Situation>;
    list(filters: SituationFilters): Promise<Situation[]>;
  };
  observations: {
    create(data: CreateObservationDTO): Promise<Observation>;
  };
  decisions: {
    create(data: CreateDecisionDTO): Promise<Decision>;
  };
}

// Use in verticals
import { CoreAPIClient } from '@aivio/shared-types';
```

---

## 🔐 Authentication & Tenant Isolation

### Service Account Tokens

Verticals authenticate to core using Firebase service account tokens:

```typescript
import * as admin from 'firebase-admin';

// Initialize with service account
const serviceAccount = require('./service-account.json');
admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });

// Generate token with custom claims
const token = await admin.auth().createCustomToken(userId, {
  tenantId: 'broker-abc-123',
  roles: ['BROKER_ADMIN']
});
```

### Tenant Isolation

Core enforces tenant isolation at every level:
1. **Middleware**: Extracts `tenantId` from JWT
2. **Repositories**: All queries scoped to tenant
3. **Firestore Rules**: Block cross-tenant access

```javascript
// Firestore security rules
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function getUserTenant() {
      return request.auth.token.tenantId;
    }
    
    match /tenants/{tenantId}/{document=**} {
      allow read, write: if request.auth != null 
                         && getUserTenant() == tenantId;
    }
  }
}
```

---

## 📦 Deployment Strategy

### Development Environment
```
aivio-core-dev.uc.r.appspot.com     → Core API (dev)
aivio-shipping-dev.uc.r.appspot.com → Shipping vertical (dev)
```

### Production Environment
```
core-api.aivio.com                  → Core API (prod)
shipping.aivio.com                  → Shipping vertical (prod)
insurance.aivio.com                 → Insurance vertical (prod)
```

### Environment Variables
```bash
# In shipping vertical .env
AIVIO_CORE_URL=https://core-api.aivio.com
FIREBASE_PROJECT_ID=aivio-core-prod
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json
```

---

## 📝 Key Takeaway

**The suggested structure was mixing concerns**. Here's the fix:

```
❌ @aivio/core/domain/entities/Case.ts
✅ @aivio/core/models/Situation.ts

❌ @aivio/core/domain/entities/Organization.ts
✅ @aivio/verticals/{vertical}/models/OrganizationExtension.ts

❌ @aivio/core with domain-specific types
✅ @aivio/core is 100% domain-agnostic
   @aivio/verticals/{vertical} contains domain logic

❌ Verticals embedded in core repository
✅ Verticals as separate projects calling core REST API
```

**Current implementation follows the spec exactly** ✅

### Repository Structure
```
/aivio-monorepo (or separate repos)
├── /aivio-core              ← This repository (50% complete)
├── /aivio-shipping          ← Future: Separate project
└── /aivio-insurance         ← Future: Separate project
```

### 4. Reusable Infrastructure
- Auth, storage, events, agent framework shared
- Each vertical gets multi-tenancy, RBAC, audit trail for free

### 5. Composability
- Mix multiple verticals in one tenant (insurance + legal)
- Vertical can extend another vertical

---

## 🚀 Implementation Roadmap

### Phase 1: Core (Current)
- ✅ Core models (Situation, Observation, Decision, AgentRun)
- 🔄 Storage layer (DAOs)
- 🔄 Auth & tenancy
- 🔄 REST API
- 🔄 Event bus
- 🔄 Agent framework

### Phase 2: Infrastructure
- Firestore implementations
- Pub/Sub event publisher
- LLM provider integration

### Phase 3: First Vertical (Shipping)
- Shipping models
- Shipping agents
- Shipping UI
- Broker cockpit

### Phase 4: Additional Verticals
- Insurance vertical
- HSE vertical
- etc.

---

## 📝 Key Takeaway

**The suggested structure was mixing concerns**. Here's the fix:

```
❌ @aivio/core/domain/entities/Case.ts
✅ @aivio/core/models/Situation.ts

❌ @aivio/core/domain/entities/Organization.ts
✅ @aivio/verticals/{vertical}/models/OrganizationExtension.ts

❌ @aivio/core with domain-specific types
✅ @aivio/core is 100% domain-agnostic
   @aivio/verticals/{vertical} contains domain logic
```

**Current implementation follows the spec exactly** ✅
