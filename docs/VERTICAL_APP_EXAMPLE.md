# Vertical Application Integration Example

This is a minimal example showing how a vertical application (e.g., Shipping Portal) integrates with Aivio Core.

## Project Structure

```
aivio-shipping/
├── src/
│   ├── config/
│   │   └── firebase.ts          # Firebase config
│   ├── services/
│   │   └── coreApi.ts           # Core API client
│   ├── hooks/
│   │   └── useAuth.ts           # Authentication hook
│   └── pages/
│       ├── LoginPage.tsx        # Login UI
│       └── DashboardPage.tsx    # Main app
└── package.json
```

## 1. Firebase Configuration

```typescript
// src/config/firebase.ts
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: "aivio-core.firebaseapp.com",
  projectId: "aivio-core",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
```

## 2. Core API Client

```typescript
// src/services/coreApi.ts
import { auth } from '../config/firebase';

const CORE_API_BASE = process.env.REACT_APP_CORE_API_URL || 'http://localhost:3000/core/v1';

async function getAuthToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User not authenticated');
  }
  return user.getIdToken();
}

export async function coreApiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = await getAuthToken();
  
  const response = await fetch(`${CORE_API_BASE}${endpoint}`, {
    ...options,
    headers: {
      ...options.headers,
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(error.error || 'API request failed');
  }
  
  return response.json();
}

// Typed API methods
export const coreApi = {
  // User
  getCurrentUser: () => 
    coreApiRequest<UserInfo>('/user/me'),

  // Situations
  getSituations: (params?: { type?: string; status?: string }) => 
    coreApiRequest<Situation[]>(`/situations?${new URLSearchParams(params)}`),
  
  getSituation: (id: string) => 
    coreApiRequest<Situation>(`/situations/${id}`),
  
  createSituation: (data: CreateSituationDTO) =>
    coreApiRequest<Situation>('/situations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  
  updateSituation: (id: string, data: UpdateSituationDTO) =>
    coreApiRequest<Situation>(`/situations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  // Observations
  createObservation: (data: CreateObservationDTO) =>
    coreApiRequest<Observation>('/observations', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getObservationsForSituation: (situationId: string) =>
    coreApiRequest<Observation[]>(`/observations?situationId=${situationId}`),

  // Decisions
  createDecision: (data: CreateDecisionDTO) =>
    coreApiRequest<Decision>('/decisions', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getDecisionsForSituation: (situationId: string) =>
    coreApiRequest<Decision[]>(`/decisions?situationId=${situationId}`),

  // Agent Runs
  triggerAgent: (data: CreateAgentRunDTO) =>
    coreApiRequest<AgentRun>('/agent-runs', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  getAgentRun: (id: string) =>
    coreApiRequest<AgentRun>(`/agent-runs/${id}`),
};

// Type definitions (should match Core API models)
interface UserInfo {
  uid: string;
  email: string;
  tenantId: string;
  roles: string[];
}

interface Situation {
  id: string;
  tenantId: string;
  type: string;
  title: string;
  description?: string;
  status: 'open' | 'closed';
  createdAt: string;
  updatedAt: string;
  metadata: Record<string, any>;
}

interface CreateSituationDTO {
  type: string;
  title: string;
  description?: string;
  metadata?: Record<string, any>;
}

interface UpdateSituationDTO {
  title?: string;
  description?: string;
  metadata?: Record<string, any>;
}

interface Observation {
  id: string;
  tenantId: string;
  situationId: string;
  sourceType: string;
  sourceRef: string;
  timestamp: string;
  rawText: string;
  rawPayload: Record<string, any>;
  attachments: string[];
  hash: string;
  createdAt: string;
}

interface CreateObservationDTO {
  tenantId: string;
  situationId: string;
  sourceType: 'EMAIL' | 'API' | 'MANUAL' | 'SENSOR' | 'WEBHOOK';
  sourceRef: string;
  timestamp?: string;
  rawText: string;
  rawPayload?: Record<string, any>;
  attachments?: string[];
}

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

interface CreateDecisionDTO {
  tenantId: string;
  situationId: string;
  actorUserId: string;
  contextType: string;
  contextRef: string;
  action: string;
  reasons?: string[];
  note?: string;
  timestamp?: string;
}

interface AgentRun {
  id: string;
  tenantId: string;
  situationId: string;
  agentName: string;
  inputRefs: string[];
  inputJson: Record<string, any>;
  startedAt: string;
  completedAt: string | null;
  status: 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED';
  outputJson: Record<string, any>;
  errors: string[];
  trace: Record<string, any>;
}

interface CreateAgentRunDTO {
  tenantId: string;
  agentName: string;
  situationId: string;
  inputRefs: string[];
  inputJson?: Record<string, any>;
  trace?: Record<string, any>;
}
```

## 3. Authentication Hook

```typescript
// src/hooks/useAuth.ts
import { useEffect, useState } from 'react';
import { 
  onAuthStateChanged, 
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  User 
} from 'firebase/auth';
import { auth } from '../config/firebase';
import { coreApi } from '../services/coreApi';

interface AuthState {
  user: User | null;
  userInfo: any | null;
  loading: boolean;
  error: string | null;
}

export function useAuth() {
  const [state, setState] = useState<AuthState>({
    user: null,
    userInfo: null,
    loading: true,
    error: null,
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          // Fetch user info from Core API (includes custom claims)
          const userInfo = await coreApi.getCurrentUser();
          setState({ user, userInfo, loading: false, error: null });
        } catch (error) {
          console.error('Failed to fetch user info:', error);
          setState({ user, userInfo: null, loading: false, error: 'Failed to load user data' });
        }
      } else {
        setState({ user: null, userInfo: null, loading: false, error: null });
      }
    });

    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      setState(prev => ({ ...prev, loading: true, error: null }));
      await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged will handle the rest
    } catch (error: any) {
      setState(prev => ({ 
        ...prev, 
        loading: false, 
        error: error.message || 'Login failed' 
      }));
      throw error;
    }
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error('Sign out failed:', error);
    }
  };

  return {
    user: state.user,
    userInfo: state.userInfo,
    loading: state.loading,
    error: state.error,
    signIn,
    signOut,
    isAuthenticated: !!state.user,
    isAdmin: state.userInfo?.roles?.includes('TENANT_ADMIN') || false,
  };
}
```

## 4. Login Page

```typescript
// src/pages/LoginPage.tsx
import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useNavigate } from 'react-router-dom';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { signIn, loading, error } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      await signIn(email, password);
      navigate('/dashboard');
    } catch (error) {
      // Error handled in useAuth hook
    }
  };

  return (
    <div className="login-container">
      <h1>Shipping Portal Login</h1>
      
      <form onSubmit={handleSubmit}>
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        
        <button type="submit" disabled={loading}>
          {loading ? 'Logging in...' : 'Login'}
        </button>
        
        {error && <div className="error">{error}</div>}
      </form>
    </div>
  );
}
```

## 5. Dashboard Page

```typescript
// src/pages/DashboardPage.tsx
import React, { useEffect, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { coreApi } from '../services/coreApi';

export function DashboardPage() {
  const { user, userInfo, signOut } = useAuth();
  const [situations, setSituations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadSituations();
  }, []);

  const loadSituations = async () => {
    try {
      const data = await coreApi.getSituations({ status: 'open' });
      setSituations(data);
    } catch (error) {
      console.error('Failed to load situations:', error);
    } finally {
      setLoading(false);
    }
  };

  const createNewSituation = async () => {
    try {
      await coreApi.createSituation({
        type: 'vessel-delay',
        title: 'New Vessel Delay',
        description: 'Port congestion causing delay',
        metadata: {
          vesselName: 'MV Example',
          port: 'Singapore',
        },
      });
      
      // Reload list
      await loadSituations();
    } catch (error) {
      console.error('Failed to create situation:', error);
    }
  };

  if (loading) {
    return <div>Loading...</div>;
  }

  return (
    <div className="dashboard">
      <header>
        <h1>Shipping Portal</h1>
        <div className="user-info">
          <span>{userInfo?.email}</span>
          <span className="tenant-badge">{userInfo?.tenantId}</span>
          <button onClick={signOut}>Logout</button>
        </div>
      </header>

      <main>
        <div className="toolbar">
          <h2>Open Situations</h2>
          <button onClick={createNewSituation}>+ New Situation</button>
        </div>

        <div className="situations-list">
          {situations.map((situation: any) => (
            <div key={situation.id} className="situation-card">
              <h3>{situation.title}</h3>
              <p>{situation.description}</p>
              <small>Type: {situation.type}</small>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
```

## 6. Environment Variables

```bash
# .env
REACT_APP_FIREBASE_API_KEY=your-firebase-api-key
REACT_APP_FIREBASE_AUTH_DOMAIN=aivio-core.firebaseapp.com
REACT_APP_FIREBASE_PROJECT_ID=aivio-core
REACT_APP_CORE_API_URL=http://localhost:3000/core/v1
```

## 7. Package Dependencies

```json
{
  "name": "aivio-shipping",
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.20.0",
    "firebase": "^10.7.0"
  }
}
```

## Key Points

1. **Firebase SDK handles all auth**: Login, logout, token refresh, session persistence
2. **Core API is just a REST client**: Standard fetch calls with Bearer token
3. **Custom claims automatically included**: Token contains tenantId and roles
4. **Type-safe API client**: TypeScript interfaces match Core API models
5. **Simple React hooks**: `useAuth` manages authentication state

## Testing Locally

1. Start Core API: `cd aivio-core && npm run dev`
2. Start vertical app: `cd aivio-shipping && npm start`
3. Create test user via Core API:
```bash
curl -X POST http://localhost:3000/core/v1/users \
  -H "Authorization: Bearer <admin-token>" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@shipping.com",
    "password": "testpass123",
    "roles": ["TENANT_USER"],
    "tenantId": "tenant_shipping_123"
  }'
```
4. Login with test credentials
5. View situations, create observations, trigger agents!

This pattern scales to any number of vertical applications (insurance, HSE, etc.) - they all authenticate the same way and call the same Core API.
