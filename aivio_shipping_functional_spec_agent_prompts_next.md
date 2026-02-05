# Aivio Shipping – Functional Spec + Agent Prompts (Next.js + Firebase + Aivio Core REST)

> **Audience:** this spec is written to be consumed by **agentic AI coding agents** and humans. It defines the MVP end-to-end: data model, APIs, agents, prompts, workflows, UI surfaces, and security boundaries.
>
> **Core product rule:** *The broker’s cockpit is the source of truth.* Owners/charterers receive **controlled projections** that increase broker value without exposing market intelligence, alternatives, scoring internals, or raw source data.

---

## 0) Tech & Deployment Constraints

### 0.1 Frontend
- **Next.js + React** (TypeScript)
- UI requirement: fast, minimal, broker-centric
- Auth: Firebase Auth

### 0.2 Backend / Hosting
- **Firebase / Google Cloud**
- Suggested components:
  - Firebase Auth (identity)
  - Firestore (operational store) or Cloud SQL (if relational becomes necessary); MVP can be Firestore
  - Cloud Functions / Cloud Run (REST APIs)
  - Pub/Sub (event bus) for async processing
  - Secret Manager for provider keys
  - (Optional) Cloud Tasks for retries / backoff

### 0.3 AI Runtime
- LLM access via your chosen provider (Gemini, etc.)
- Agent execution: Cloud Run/Functions jobs triggered by Pub/Sub events
- Strict JSON output enforcement for all agents

---

## 1) System Topology

### 1.1 Two-layer application model

**Layer A: Aivio Core (domain-agnostic)**
- Owns:
  - Tenancy, auth mapping, RBAC primitives
  - Observation capture + provenance
  - Decision logging + audit trail
  - Agent execution framework (generic)
  - REST API surface (generic)

**Layer B: Aivio Shipping (domain-specific)**
- Owns:
  - Shipping domain models (VesselOpportunity, CargoOpportunity, MatchSuggestion, etc.)
  - Shipping agent prompts + heuristics
  - Shipping UI (broker cockpit)
  - Owner/Charterer projections (controlled views)

**Hard rule:** Aivio Core must not contain shipping terminology or shipping-specific schemas.

### 1.2 Suggested repo layout

- `aivio-core/`
  - `/api` (REST, OpenAPI)
  - `/agents` (generic runner, validators)
  - `/storage` (DAO)
  - `/auth` (Firebase token verification)
  - `/events` (Pub/Sub producers/consumers)

- `aivio-shipping/`
  - `/web` (Next.js app)
  - `/api` (shipping REST endpoints; can be separate Cloud Run or Functions)
  - `/agents` (shipping agent implementations + prompts)
  - `/domain` (shipping schemas)
  - `/projections` (owner/charterer views)

---

## 2) Roles, Tenancy, and Security

### 2.1 Roles (RBAC)
- `BROKER_ADMIN`
- `BROKER_USER`
- `OWNER_VIEWER`
- `CHARTERER_VIEWER`

### 2.2 Data visibility rules (non-negotiable)

**Broker roles can access:**
- Market Board (all active opportunities in their tenant)
- Raw sources (emails / manual notes) *only within tenant*
- Match suggestions + scores + confidence + explanations
- Decision log actions

**Owner/Charterer viewers can access ONLY:**
- Broker-approved **Projections** (summaries, timelines, statuses)
- Explicitly shared documents/notes authored by broker

**Owner/Charterer MUST NOT access:**
- Market board
- Alternative opportunities
- Scoring model, confidence internals
- Raw emails or raw messages
- Any cross-tenant data

### 2.3 Auth model
- All requests are authenticated with Firebase ID token
- Server verifies token, resolves to:
  - `userId`
  - `tenantId`
  - `roles[]`

### 2.4 Audit requirements
- Every user action and agent action must write a structured audit entry:
  - who, what, when
  - source references
  - output hashes (optional)

---

## 3) Aivio Core (Domain-Agnostic) – Functional Requirements

### 3.1 Core concepts (generic)

#### 3.1.1 Situation
A durable container representing “an ongoing decision context”.

**Generic JSON:**
```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "type": "string",
  "title": "string",
  "status": "open|closed",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  "metadata": {}
}
```

#### 3.1.2 Observation
A piece of information that may change a situation.

```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "situationId": "uuid",
  "sourceType": "email|manual|api",
  "sourceRef": "string",
  "timestamp": "ISO-8601",
  "rawText": "string",
  "rawPayload": {},
  "attachments": [],
  "hash": "string",
  "createdAt": "ISO-8601"
}
```

#### 3.1.3 Decision
A human choice taken in context.

```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "situationId": "uuid",
  "actorUserId": "uuid",
  "contextType": "string",
  "contextRef": "string",
  "action": "string",
  "reasons": ["string"],
  "note": "string",
  "timestamp": "ISO-8601"
}
```

#### 3.1.4 AgentRun
A record of an AI agent execution.

```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "agentName": "string",
  "inputRefs": ["string"],
  "startedAt": "ISO-8601",
  "completedAt": "ISO-8601",
  "status": "success|failed|partial",
  "outputJson": {},
  "errors": ["string"],
  "trace": {}
}
```

### 3.2 Aivio Core REST API (domain-agnostic)

**Base URL:** `/core/v1`

Required endpoints:

#### 3.2.1 Tenancy & users
- `GET /me` → returns user/tenant/roles

#### 3.2.2 Situations
- `POST /situations`
- `GET /situations?status=open&limit=...`
- `GET /situations/:id`
- `PATCH /situations/:id` (title/status/metadata)

#### 3.2.3 Observations
- `POST /observations` (create; attaches to situation)
- `GET /situations/:id/observations?since=...`

#### 3.2.4 Decisions
- `POST /decisions`
- `GET /situations/:id/decisions`

#### 3.2.5 Agent runs
- `POST /agent-runs` (enqueue agent run)
- `GET /agent-runs/:id`

### 3.3 Core event bus
Core emits events to Pub/Sub:
- `core.observation.created`
- `core.decision.created`
- `core.agentrun.completed`

Event payload includes `tenantId`, `situationId`, and object IDs.

---

## 4) Shipping Domain (Aivio Shipping) – Data Model

### 4.1 Shipping Situation
For MVP, use one **Desk Situation** per tenant (or per desk).
- `Situation.type = "shipping_desk"`

### 4.2 Domain objects (stored in shipping service)

#### 4.2.1 VesselOpportunity
```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "status": "idea|subject|firm|inactive",
  "vesselName": "string",
  "vesselType": "string",
  "openPosition": "string",
  "availability": {"from": "YYYY-MM-DD", "to": "YYYY-MM-DD"},
  "notes": "string",
  "confidence": 0.0,
  "sourceObservationIds": ["uuid"],
  "lastUpdatedAt": "ISO-8601"
}
```

#### 4.2.2 CargoOpportunity
```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "status": "idea|subject|firm|inactive",
  "cargoType": "string",
  "loadPort": "string",
  "dischargePort": "string",
  "laycan": {"from": "YYYY-MM-DD", "to": "YYYY-MM-DD"},
  "notes": "string",
  "confidence": 0.0,
  "sourceObservationIds": ["uuid"],
  "lastUpdatedAt": "ISO-8601"
}
```

#### 4.2.3 MarketSignal
```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "signalType": "rate_hint|delay|cancel|fresh_interest|other",
  "summary": "string",
  "confidence": 0.0,
  "sourceObservationIds": ["uuid"],
  "timestamp": "ISO-8601"
}
```

#### 4.2.4 MatchSuggestion
```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "vesselOpportunityId": "uuid",
  "cargoOpportunityId": "uuid",
  "score": 0.0,
  "scoreBreakdown": {
    "location": 0.0,
    "timeWindow": 0.0,
    "compatibility": 0.0,
    "freshness": 0.0
  },
  "explanation": {
    "summary": "string",
    "bullets": ["string"],
    "sourceObservationIds": ["uuid"],
    "confidence": 0.0
  },
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  "status": "active|dismissed|acted"
}
```

#### 4.2.5 Projection (Owner/Charterer view object)
A broker-approved curated object.

```json
{
  "id": "uuid",
  "tenantId": "uuid",
  "projectionType": "owner_decision_summary|charterer_status_update",
  "audience": {
    "role": "OWNER_VIEWER|CHARTERER_VIEWER",
    "externalPartyId": "string"
  },
  "subject": {
    "type": "vessel|cargo|match|generic",
    "refId": "uuid"
  },
  "status": "draft|shared|archived",
  "title": "string",
  "content": {
    "summary": "string",
    "timeline": [
      {"at": "ISO-8601", "label": "string", "detail": "string"}
    ],
    "nextSteps": ["string"],
    "attachments": []
  },
  "createdByUserId": "uuid",
  "createdAt": "ISO-8601",
  "sharedAt": "ISO-8601"
}
```

---

## 5) Shipping Service REST API

**Base URL:** `/shipping/v1`

### 5.1 Broker cockpit APIs (BROKER roles only)
- `GET /board` → returns active vessels, cargoes, match suggestions, signals, plus “recently changed” markers
- `GET /vessels?status=active`
- `GET /cargoes?status=active`
- `GET /matches?status=active&limit=...`
- `POST /matches/:id/action` → `{ action: accept|reject|wait|ignore, reasons:[], note?:"" }`
- `POST /opportunities/:type/:id/action` (type=vessel|cargo)
- `POST /manual-note` → creates Core Observation (sourceType=manual) and triggers pipeline

### 5.2 Projection APIs (broker creates, owner/charterer consumes)
- `POST /projections` (broker creates draft)
- `PATCH /projections/:id` (edit draft)
- `POST /projections/:id/share` (share to audience)
- `GET /projections?audience=me` (owner/charterer lists their shared projections)
- `GET /projections/:id` (audience must match)

### 5.3 Integration hooks (MVP)
- `POST /ingest/email` (internal; invoked by email connector job)

---

## 6) UI Specification (Next.js)

### 6.1 Broker Cockpit (primary screen)
Route: `/app/board`

Must show (single screen):
- **Active Vessels** list
- **Active Cargoes** list
- **Top Matches** list (ranked)
- **Recent Changes** activity strip

Each list item includes:
- Title line
- Status badge (idea/subject/firm)
- Time sensitivity indicator (e.g., “expires in 18h”)
- “Changed recently” dot

Broker actions:
- Click vessel/cargo → detail drawer (source snippets + structured fields)
- Click match → match drawer with explanation + actions
- Actions on match/opportunity:
  - Accept / Reject / Wait / Ignore
  - After action: quick reason picker (1–2 taps)

### 6.2 Opportunity Detail Drawer
Must include:
- Structured fields
- Confidence indicator (broker only)
- Sources list (email snippets, manual notes)
- “Create projection” button (broker-only)

### 6.3 Match Detail Drawer
Must include:
- Explanation summary + bullets
- Source references (not raw emails for external users)
- Action buttons

### 6.4 Projection Builder (Broker)
Route: `/app/projections/new?subjectType=...&refId=...`
- Pre-filled content from selected subject + decision log context
- Broker edits summary/timeline/next steps
- Select audience (owner/charterer contact)
- Share button

### 6.5 Projection Viewer (Owner/Charterer)
Route: `/p/:projectionId`
- Shows curated summary/timeline/next steps
- No links to market board
- No mention of scoring/confidence

---

## 7) Event-Driven Workflow

### 7.1 Ingestion workflow
1. Email arrives / manual note created
2. Shipping service creates a **Core Observation** via `POST /core/v1/observations`
3. Core emits `core.observation.created`
4. Shipping agent pipeline consumes the event and produces updates to shipping domain objects

### 7.2 Agent pipeline stages
For each new observation:
1. **Classifier Agent** → classification label + confidence
2. **Extractor Agent** → structured entities + evidence
3. **State Updater Agent** → create/update/inactivate domain objects (vessels/cargoes/signals)
4. **Matcher Agent** (triggered when vessel/cargo updated) → generate/refresh match suggestions
5. **Explainer Agent** (for each match) → plain-language explanation with source refs

### 7.3 Decision workflow
1. Broker action on match/opportunity
2. Shipping service writes **Core Decision** via `POST /core/v1/decisions`
3. Core emits `core.decision.created`
4. **Profile Agent** updates broker preference model (MVP: ranking tweaks only)

---

## 8) Agent Implementation Contract

### 8.1 Hard output constraints
All agents MUST:
- Output **valid JSON** matching the schema provided
- Include `confidence` (0–1)
- Include `evidence` mapping that references input observation IDs and quotes (short)
- Never invent data not supported by evidence

### 8.2 Common agent I/O envelope

**Input envelope**:
```json
{
  "tenantId": "uuid",
  "situationId": "uuid",
  "observation": {
    "id": "uuid",
    "timestamp": "ISO-8601",
    "rawText": "string"
  },
  "context": {
    "knownVessels": [],
    "knownCargoes": [],
    "recentSignals": []
  }
}
```

**Output envelope**:
```json
{
  "agent": "string",
  "version": "string",
  "confidence": 0.0,
  "data": {},
  "evidence": [
    {"observationId": "uuid", "quote": "string", "field": "string"}
  ],
  "warnings": ["string"]
}
```

---

## 9) Prompt Pack (Agent-Ready)

> Prompts are written as templates. Use the same three-level structure:
> 1) **Core System Prompt** (Aivio Core policy)
> 2) **Shipping Domain Adapter Prompt**
> 3) **Task Prompt** (per agent)

### 9.1 Core System Prompt (Aivio Core policy)

**SYSTEM (CORE_POLICY):**
- You are an enterprise-grade extraction and decision-support agent.
- You MUST output only valid JSON that matches the provided schema.
- Never fabricate facts.
- All extracted fields must be supported by an evidence quote from the input.
- If unsure, leave fields null and reduce confidence.
- Do not reveal hidden reasoning.
- Keep evidence quotes short (<= 20 words).
- Prefer conservative interpretation.

### 9.2 Shipping Domain Adapter Prompt

**SYSTEM (SHIPPING_ADAPTER):**
- Domain: shipping brokerage (broker-first).
- You will see unstructured broker communications.
- Recognize these concepts when present:
  - open tonnage (vessel availability)
  - cargo idea (cargo need)
  - fixture update
  - market signal (rate hint, delay, cancellation, fresh interest)
- Fields may be partial.
- Date windows may be implied.
- Always preserve status if mentioned: idea/subject/firm.

---

## 9.3 Classifier Agent Prompt

**TASK (CLASSIFIER):**
Input: observation.rawText
Output schema:
```json
{
  "agent":"classifier",
  "version":"1.0",
  "confidence":0.0,
  "data":{
    "classification":"OPEN_TONNAGE|CARGO_IDEA|FIXTURE_UPDATE|MARKET_SIGNAL|IRRELEVANT"
  },
  "evidence":[],
  "warnings":[]
}
```

**TASK INSTRUCTIONS:**
- Classify the message into exactly one label.
- If message is mostly logistics or greetings, use IRRELEVANT.
- Provide 1–3 evidence quotes.

---

## 9.4 Extraction Agent Prompt

**TASK (EXTRACTOR):**
Output schema:
```json
{
  "agent":"extractor",
  "version":"1.0",
  "confidence":0.0,
  "data":{
    "status":"idea|subject|firm|null",
    "vessel":{
      "name":"string|null",
      "type":"string|null",
      "openPosition":"string|null",
      "availabilityFrom":"YYYY-MM-DD|null",
      "availabilityTo":"YYYY-MM-DD|null"
    },
    "cargo":{
      "type":"string|null",
      "loadPort":"string|null",
      "dischargePort":"string|null",
      "laycanFrom":"YYYY-MM-DD|null",
      "laycanTo":"YYYY-MM-DD|null"
    },
    "rateHint":"string|null",
    "notes":"string|null"
  },
  "evidence":[],
  "warnings":[]
}
```

**TASK INSTRUCTIONS:**
- Extract only what is present.
- Normalize dates; if only month/day provided, warn and set null.
- If both vessel and cargo appear, fill both.
- Keep `notes` short; do not paraphrase excessively.

---

## 9.5 State Updater Agent Prompt

**TASK (STATE_UPDATER):**
Input:
- classification output
- extractor output
- current knownVessels/knownCargoes (summaries)

Output schema:
```json
{
  "agent":"state_updater",
  "version":"1.0",
  "confidence":0.0,
  "data":{
    "operations":[
      {
        "op":"create|update|inactivate|noop",
        "entityType":"vessel|cargo|signal",
        "entityId":"uuid|null",
        "patch":{},
        "linkObservationId":"uuid"
      }
    ]
  },
  "evidence":[],
  "warnings":[]
}
```

**TASK INSTRUCTIONS:**
- Prefer UPDATE when a likely match exists (same vessel name OR same cargo ports + laycan overlap).
- If uncertain, CREATE with lower confidence rather than corrupt an existing entity.
- Inactivate older entities only when the new message clearly supersedes them.

---

## 9.6 Matching Agent Prompt

**TASK (MATCHER):**
Input:
- a vesselOpportunity (or cargoOpportunity) that changed
- list of candidate opposite opportunities

Output schema:
```json
{
  "agent":"matcher",
  "version":"1.0",
  "confidence":0.0,
  "data":{
    "matches":[
      {
        "vesselOpportunityId":"uuid",
        "cargoOpportunityId":"uuid",
        "score":0.0,
        "scoreBreakdown":{
          "location":0.0,
          "timeWindow":0.0,
          "compatibility":0.0,
          "freshness":0.0
        }
      }
    ]
  },
  "evidence":[],
  "warnings":[]
}
```

**TASK INSTRUCTIONS:**
- Generate top 1–10 matches.
- Use heuristics:
  - location: string similarity and known region groupings if available
  - timeWindow: overlap between availability and laycan
  - compatibility: if vessel type and cargo type do not conflict
  - freshness: newer updates get higher freshness
- Do not exceed 10 matches.

---

## 9.7 Explanation Agent Prompt (Broker-facing)

**TASK (EXPLAINER_BROKER):**
Input:
- match with scoreBreakdown
- underlying vessel/cargo fields
- source observation snippets (short)

Output schema:
```json
{
  "agent":"explainer_broker",
  "version":"1.0",
  "confidence":0.0,
  "data":{
    "summary":"string",
    "bullets":["string"],
    "sourceObservationIds":["uuid"],
    "caveats":["string"]
  },
  "evidence":[],
  "warnings":[]
}
```

**TASK INSTRUCTIONS:**
- Write a one-sentence summary + 2–5 bullets.
- Include at least one caveat if data is incomplete.
- Never mention internal scoring.
- Keep language broker-practical.

---

## 9.8 Projection Draft Agent Prompt (Owner/Charterer-facing)

> This agent helps a broker create a **draft** projection. Broker must approve/edit before sharing.

**TASK (PROJECTION_DRAFTER):**
Input:
- subject entity (vessel/cargo/match)
- recent decisions (optional)

Output schema:
```json
{
  "agent":"projection_drafter",
  "version":"1.0",
  "confidence":0.0,
  "data":{
    "title":"string",
    "summary":"string",
    "timeline":[{"at":"ISO-8601","label":"string","detail":"string"}],
    "nextSteps":["string"],
    "safeToShare":true
  },
  "evidence":[],
  "warnings":[]
}
```

**TASK INSTRUCTIONS (CRITICAL):**
- The draft must be safe for external viewing.
- DO NOT include:
  - alternative opportunities
  - other counterparties
  - market board context
  - raw email text
  - confidence or scoring
- Use neutral, professional wording.

---

## 9.9 Decision Reasons Suggestion Agent Prompt

**TASK (REASON_SUGGESTER):**
Input:
- the match/opportunity context
- a short broker action

Output schema:
```json
{
  "agent":"reason_suggester",
  "version":"1.0",
  "confidence":0.0,
  "data":{
    "suggestedReasons":["string"],
    "allowFreeText":true
  },
  "evidence":[],
  "warnings":[]
}
```

**TASK INSTRUCTIONS:**
- Suggest 4–8 short reasons.
- Prefer broker-operational reasons:
  - timing mismatch
  - rate not workable
  - position not workable
  - counterparty preference
  - vessel/cargo mismatch
  - waiting for confirmation

---

## 10) Shipping Agent Orchestration (Pseudo)

### 10.1 Observation handler
1. Receive `core.observation.created`
2. Run `classifier`
3. If classification != IRRELEVANT:
   - Run `extractor`
   - Run `state_updater`
   - Apply operations to shipping DB
   - For each updated/created vessel/cargo:
     - Run `matcher`
     - Persist matches
     - For each match: run `explainer_broker`

### 10.2 Decision handler
1. Receive `core.decision.created`
2. Update match/opportunity status
3. (Optional MVP) Update broker profile signals (simple counters)

---

## 11) Storage Strategy (MVP)

### 11.1 Core storage (Firestore)
Collections:
- `tenants/{tenantId}/situations/{situationId}`
- `tenants/{tenantId}/observations/{observationId}`
- `tenants/{tenantId}/decisions/{decisionId}`
- `tenants/{tenantId}/agentRuns/{agentRunId}`

### 11.2 Shipping storage (Firestore)
Collections:
- `tenants/{tenantId}/shipping/vessels/{id}`
- `tenants/{tenantId}/shipping/cargoes/{id}`
- `tenants/{tenantId}/shipping/signals/{id}`
- `tenants/{tenantId}/shipping/matches/{id}`
- `tenants/{tenantId}/shipping/projections/{id}`

All documents include `tenantId` and must enforce security rules.

---

## 12) Security Rules (Firebase)

### 12.1 Firestore rules high level
- Broker roles: read/write shipping + core objects for their tenant
- Owner/Charterer: read only `projections` where `audience.externalPartyId` matches their mapped identity

### 12.2 Mapping external identities
- External parties authenticate with Firebase Auth
- Create a mapping table:
  - `externalPartyId` ↔ `firebaseUid`
  - assigned role `OWNER_VIEWER` or `CHARTERER_VIEWER`

---

## 13) MVP Acceptance Criteria

### 13.1 Broker workflow success
- Broker can connect email OR use manual quick-add
- Within minutes, board updates with structured opportunities
- Board highlights changes and shows top matches
- Broker can act (accept/reject/wait/ignore) in < 10 seconds
- Decision reasons captured with 1–2 taps

### 13.2 Trust requirements
- Every broker-visible entity must show its source observations
- Every match must have explanation + source refs
- Any missing evidence → feature hides instead of hallucinating

### 13.3 External projections success
- Broker can generate a safe draft projection
- Broker can edit and share
- Owner/charterer sees only curated content

---

## 14) Agent Test Suite Requirements (for coding agents)

Implement automated tests:
- JSON schema validation for each agent output
- Hallucination guard test: extractor must not emit fields without evidence
- RBAC test: owner/charterer cannot access broker endpoints
- Projection safety test: projection drafter output must not contain forbidden tokens (e.g., “score”, “confidence”, “alternative”, raw email blocks)

---

## 15) Implementation Sequencing (recommended)

1. Aivio Core minimal REST + auth + observation + decision
2. Shipping DB + `/board` endpoint
3. Manual quick-add → observation → pipeline
4. Classifier + extractor + state updater
5. Matching + explanation
6. Broker actions + decision logging
7. Projection builder + safety drafter
8. Owner/charterer viewer

---

## Appendix A) Forbidden content list for external projections
External content must NOT include:
- “confidence”, “score”, “ranking”, “alternatives”, “other options”, “market board”, “competitor”, “another vessel”, “other cargo”
- any raw email text blocks
- any mention of data sources beyond “broker communications”

---

**End of specification**

