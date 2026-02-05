# Aivio Core

**Version**: 0.1.0-alpha  
**Status**: 🟡 In Development  
**Started**: February 5, 2026

---

## Overview

Aivio Core is a domain-agnostic SaaS backend platform providing essential enterprise functionality through a REST API:

- 🔐 **Authentication & Authorization** (Firebase Auth + RBAC)
- 🏢 **Multi-tenancy** with strict tenant isolation
- 🤖 **AI/LLM Agent Execution** framework
- 📊 **Audit Trail** (observation capture, decision logging)
- 📡 **Event-Driven Architecture** (Pub/Sub)

**Core Principle**: Domain-agnostic foundation that can power any vertical SaaS solution.

---

## Architecture

### Core Components

```
┌─────────────────────────────────────────────────────────────┐
│                     REST API (/core/v1)                     │
├─────────────────────────────────────────────────────────────┤
│  Situations  │  Observations  │  Decisions  │  Agent Runs  │
├─────────────────────────────────────────────────────────────┤
│              Auth & Tenancy Layer (RBAC)                    │
├─────────────────────────────────────────────────────────────┤
│                   Storage Layer (Firestore)                 │
└─────────────────────────────────────────────────────────────┘
         │                                           │
         ▼                                           ▼
   ┌──────────┐                              ┌──────────────┐
   │  Pub/Sub │                              │ Agent        │
   │  Events  │                              │ Execution    │
   └──────────┘                              └──────────────┘
```

### Core Data Models

1. **Situation**: Durable decision context container
2. **Observation**: Information that may change a situation
3. **Decision**: Human choices with reasons and context
4. **AgentRun**: AI agent execution records with provenance

---

## Tech Stack

- **Runtime**: Node.js 18+ / TypeScript
- **API Framework**: Express
- **Cloud Platform**: Google Cloud / Firebase
- **Authentication**: Firebase Auth
- **Database**: Firestore
- **Event Bus**: Google Cloud Pub/Sub
- **Validation**: Zod
- **Testing**: Jest + Supertest

---

## Project Structure

```
aivio-core/
├── docs/                          # Documentation
│   ├── IMPLEMENTATION_PLAN.md    # Detailed implementation roadmap
│   ├── CURRENT_STATUS.md         # Live status tracking
│   ├── API.md                    # API documentation (TBD)
│   └── ARCHITECTURE.md           # Architecture details (TBD)
├── src/
│   ├── api/                      # REST API endpoints
│   ├── auth/                     # Firebase Auth integration
│   ├── models/                   # Core data models
│   ├── storage/                  # Firestore DAOs
│   ├── agents/                   # Agent execution framework
│   ├── events/                   # Pub/Sub producers/consumers
│   ├── middleware/               # Auth, validation, errors
│   └── utils/                    # Shared utilities
├── tests/
│   ├── unit/
│   └── integration/
├── config/                       # Configuration files
├── package.json
├── tsconfig.json
└── README.md                     # This file
```

---

## Getting Started

### Prerequisites

- Node.js 18+
- Firebase project with Admin SDK credentials
- Google Cloud project with Pub/Sub enabled
- Firestore database created

### Installation

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
# Edit .env with your Firebase/GCP credentials

# Run in development mode
npm run dev

# Run tests
npm test

# Build for production
npm run build

# Start production server
npm start
```

### Configuration

Create a `.env` file:

```env
# Firebase
FIREBASE_PROJECT_ID=your-project-id
GOOGLE_APPLICATION_CREDENTIALS=./path/to/service-account.json

# Google Cloud
GCP_PROJECT_ID=your-gcp-project

# API
PORT=3000
NODE_ENV=development

# LLM Provider
GEMINI_API_KEY=your-api-key
```

---

## API Documentation

### Base URL
```
https://api.aivio.core/core/v1
```

### Authentication
All requests require Firebase ID token:
```
Authorization: Bearer <firebase-id-token>
```

### Endpoints

#### User & Tenancy
- `GET /me` - Get current user context

#### Situations
- `POST /situations` - Create situation
- `GET /situations` - List situations
- `GET /situations/:id` - Get situation
- `PATCH /situations/:id` - Update situation

#### Observations
- `POST /observations` - Create observation
- `GET /situations/:id/observations` - List observations

#### Decisions
- `POST /decisions` - Record decision
- `GET /situations/:id/decisions` - List decisions

#### Agent Runs
- `POST /agent-runs` - Enqueue agent run
- `GET /agent-runs/:id` - Get agent run status

See [docs/API.md](./docs/API.md) for detailed API documentation.

---

## Development

### Scripts

```bash
npm run dev          # Start development server with hot reload
npm run build        # Build TypeScript to JavaScript
npm start            # Start production server
npm test             # Run all tests
npm run test:watch   # Run tests in watch mode
npm run lint         # Lint code
npm run format       # Format code with Prettier
```

### Testing

```bash
# Unit tests
npm run test:unit

# Integration tests
npm run test:integration

# With coverage
npm run test:coverage
```

---

## Security

### RBAC Roles

- `BROKER_ADMIN` - Full access within tenant
- `BROKER_USER` - Standard user access within tenant
- `OWNER_VIEWER` - Read-only access to approved projections
- `CHARTERER_VIEWER` - Read-only access to approved projections

### Data Isolation

- All data is tenant-scoped
- Cross-tenant access is strictly forbidden
- Every request is authenticated and authorized
- Audit trail for all operations

---

## Events

Core emits events to Pub/Sub:

- `core.observation.created` - New observation created
- `core.decision.created` - Decision recorded
- `core.agentrun.completed` - Agent execution completed

Event payload includes `tenantId`, `situationId`, and object IDs.

---

## Deployment

### Cloud Run

```bash
# Build and deploy
gcloud run deploy aivio-core \
  --source . \
  --region us-central1 \
  --allow-unauthenticated
```

### Environment Variables (Cloud)

Set in Cloud Run or Cloud Functions:
- `FIREBASE_PROJECT_ID`
- `GCP_PROJECT_ID`
- `GEMINI_API_KEY` (via Secret Manager)

---

## Documentation

- [📋 Implementation Plan](./docs/IMPLEMENTATION_PLAN.md) - Detailed development roadmap
- [📊 Current Status](./docs/CURRENT_STATUS.md) - Live implementation status
- [📚 Functional Spec](./aivio_shipping_functional_spec_agent_prompts_next.md) - Complete specification
- [🔌 API Reference](./docs/API.md) - API documentation (TBD)
- [🏗️ Architecture](./docs/ARCHITECTURE.md) - Architecture details (TBD)

---

## Contributing

This is currently a private project. Development guidelines:

1. Follow TypeScript strict mode
2. Write tests for all new features
3. Update documentation
4. Follow commit message conventions
5. Ensure tenant isolation for all operations

---

## License

Proprietary - All rights reserved

---

## Support

For questions or issues, contact the development team.

---

**Built with ❤️ for domain-agnostic SaaS excellence**
