# Aivio SDK

TypeScript/JavaScript SDK for the Aivio Core API. Use this SDK in your vertical applications (ship broker, insurance, etc.) to interact with the Aivio decision intelligence platform.

## Installation

```bash
npm install @aivio/sdk firebase
```

## Quick Start

```typescript
import { AivioClient } from '@aivio/sdk';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';

// Initialize Firebase (same project as Core API)
const firebaseApp = initializeApp({
  apiKey: "your-api-key",
  authDomain: "aivio-core.firebaseapp.com",
  projectId: "aivio-core",
});

const auth = getAuth(firebaseApp);

// Sign in user
await signInWithEmailAndPassword(auth, 'user@example.com', 'password');

// Initialize Aivio client
const client = new AivioClient({
  baseURL: 'http://localhost:3000', // or your production URL
  auth
});

// Use the client
const situation = await client.situations.create({
  title: 'New cargo shipment',
  description: 'Ship 1000 containers from Shanghai to LA'
});

console.log('Created situation:', situation.id);
```

## Usage Examples

### Situations

```typescript
// Create a situation
const situation = await client.situations.create({
  title: 'Insurance claim evaluation',
  description: 'Evaluate claim #12345 for property damage',
  metadata: { claimId: '12345', amount: 50000 }
});

// Get a situation
const retrieved = await client.situations.get(situation.id);

// List situations
const { items, total } = await client.situations.list({
  status: 'open',
  limit: 10,
  offset: 0
});

// Update a situation
const updated = await client.situations.update(situation.id, {
  status: 'in_progress'
});

// Delete a situation
await client.situations.delete(situation.id);
```

### Observations

```typescript
// Add observations to a situation
await client.observations.create({
  situationId: situation.id,
  type: 'weather',
  content: 'Storm forecast in Pacific Ocean',
  confidence: 0.85,
  metadata: { source: 'NOAA' }
});

// List observations for a situation
const { items } = await client.observations.list({
  situationId: situation.id
});
```

### Decisions

```typescript
// Create a decision
const decision = await client.decisions.create({
  situationId: situation.id,
  title: 'Delay shipment by 48 hours',
  description: 'Wait for storm to pass',
  rationale: 'Safety risk is too high',
  priority: 'high'
});

// Update decision status
await client.decisions.update(decision.id, {
  status: 'approved'
});

// List decisions
const { items } = await client.decisions.list({
  situationId: situation.id,
  status: 'approved'
});
```

### Agent Runs

```typescript
// Start an agent run
const run = await client.agentRuns.create({
  situationId: situation.id,
  agentId: 'route-optimizer',
  inputJson: { origin: 'Shanghai', destination: 'LA' }
});

// Check agent run status
const status = await client.agentRuns.get(run.id);
console.log('Status:', status.status);

// List agent runs
const { items } = await client.agentRuns.list({
  situationId: situation.id,
  status: 'completed'
});
```

### User Management (Admin Only)

```typescript
// Create a new user
const user = await client.users.create({
  email: 'newuser@example.com',
  password: 'secure-password',
  displayName: 'John Doe',
  tenantId: 'tenant-123',
  roles: ['VIEWER']
});

// Get current user info
const currentUser = await client.users.getCurrentUser();
console.log('Logged in as:', currentUser.email);

// Update user (admin only)
await client.users.update(user.uid, {
  roles: ['VIEWER', 'EDITOR']
});
```

## Authentication

The SDK automatically handles authentication using Firebase ID tokens:

1. Users authenticate with Firebase Auth in your vertical app
2. SDK intercepts all API requests and injects the Firebase ID token
3. Core API validates the token and enforces tenant isolation

**Important:** Your vertical app must use the **same Firebase project** as the Core API (`aivio-core`).

## Error Handling

```typescript
try {
  const situation = await client.situations.get('non-existent-id');
} catch (error) {
  if (error.response?.status === 404) {
    console.error('Situation not found');
  } else if (error.response?.status === 403) {
    console.error('Access denied');
  } else {
    console.error('API error:', error);
  }
}
```

## React Integration

```typescript
import { AivioClient } from '@aivio/sdk';
import { getAuth } from 'firebase/auth';
import { createContext, useContext, useMemo } from 'react';

const AivioContext = createContext<AivioClient | null>(null);

export function AivioProvider({ children }: { children: React.ReactNode }) {
  const auth = getAuth();
  
  const client = useMemo(() => new AivioClient({
    baseURL: process.env.REACT_APP_AIVIO_API_URL!,
    auth
  }), [auth]);

  return (
    <AivioContext.Provider value={client}>
      {children}
    </AivioContext.Provider>
  );
}

export function useAivio() {
  const client = useContext(AivioContext);
  if (!client) {
    throw new Error('useAivio must be used within AivioProvider');
  }
  return client;
}

// Usage in components
function SituationList() {
  const aivio = useAivio();
  
  const [situations, setSituations] = useState([]);
  
  useEffect(() => {
    aivio.situations.list({ limit: 10 }).then(data => {
      setSituations(data.items);
    });
  }, [aivio]);
  
  return <div>...</div>;
}
```

## Building the SDK

```bash
cd sdk
npm install
npm run build
```

The compiled SDK will be in the `dist/` directory.

## Publishing

### Option 1: npm Registry
```bash
npm publish --access public
```

### Option 2: GitHub Packages
Add to your vertical app's package.json:
```json
{
  "dependencies": {
    "@aivio/sdk": "github:mrhagbourne/aivio-core#sdk-v0.1.0"
  }
}
```

### Option 3: Local Development
```bash
# In SDK directory
npm link

# In your vertical app
npm link @aivio/sdk
```

## TypeScript Support

The SDK is written in TypeScript and includes full type definitions. All types are exported for use in your application:

```typescript
import { Situation, Decision, CreateSituationDTO } from '@aivio/sdk';

const data: CreateSituationDTO = {
  title: 'Test',
  description: 'Test situation'
};
```

## License

MIT
