# Authentication & Authorization Guide

## Overview

Aivio Core uses **Firebase Authentication** for user identity management with a **decentralized authentication** pattern. 

**KEY POINT**: All applications (Core API and all vertical apps) use the **same Firebase project** (`aivio-core`). This enables:
- Users authenticate once across all apps
- ID tokens work with Core API
- Custom claims (tenantId, roles) shared across apps
- Single user database

Users authenticate directly in vertical applications (shipping, insurance, etc.) using Firebase SDKs, then call Core API with Firebase ID tokens.

## Architecture Pattern

```
┌──────────────────────────────────────────────────────────────┐
│                    Vertical Application                      │
│                  (e.g., Shipping Web App)                    │
│                                                              │
│  ┌────────────────────────────────────────────────────┐     │
│  │  Step 1: User Login                                │     │
│  │  ───────────────────────────────────────           │     │
│  │  import { signInWithEmailAndPassword } from        │     │
│  │         'firebase/auth';                           │     │
│  │                                                     │     │
│  │  const { user } = await signInWithEmailAndPassword(│     │
│  │    auth, email, password                           │     │
│  │  );                                                 │     │
│  │  const idToken = await user.getIdToken();          │     │
│  └────────────────────────────────────────────────────┘     │
│                          │                                   │
│                          │ Firebase ID Token                 │
│                          ▼                                   │
│  ┌────────────────────────────────────────────────────┐     │
│  │  Step 2: Call Core API                            │     │
│  │  ───────────────────────────────────────           │     │
│  │  fetch('https://api.aivio.com/core/v1/situations',│     │
│  │    {                                               │     │
│  │      headers: {                                    │     │
│  │        'Authorization': `Bearer ${idToken}`        │     │
│  │      }                                             │     │
│  │    }                                               │     │
│  │  );                                                │     │
│  └────────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────────┘
                          │
                          │ HTTP Request + ID Token
                          ▼
┌──────────────────────────────────────────────────────────────┐
│                    Aivio Core API                            │
│                                                              │
│  ┌────────────────────────────────────────────────────┐     │
│  │  Step 3: Validate Token & Extract Claims          │     │
│  │  ───────────────────────────────────────           │     │
│  │  const decodedToken = await admin.auth()           │     │
│  │    .verifyIdToken(token);                          │     │
│  │                                                     │     │
│  │  const user = {                                    │     │
│  │    uid: decodedToken.uid,                          │     │
│  │    tenantId: decodedToken.tenantId,                │     │
│  │    roles: decodedToken.roles                       │     │
│  │  };                                                │     │
│  │                                                     │     │
│  │  // Enforce tenant isolation & RBAC                │     │
│  └────────────────────────────────────────────────────┘     │
└──────────────────────────────────────────────────────────────┘
```

## Why Direct Firebase Auth?

### ✅ Benefits

1. **Better User Experience**
   - Password reset flows handled by Firebase
   - Email verification built-in
   - Social login (Google, GitHub, etc.) ready
   - Multi-factor authentication support

2. **Automatic Token Management**
   - Firebase SDKs auto-refresh expired tokens
   - Session persistence across page reloads
   - Secure token storage in browser/mobile

3. **Reduced Core API Load**
   - No authentication traffic through Core API
   - Core API focuses on business logic

4. **Industry Standard**
   - OAuth2/OIDC compliant
   - Well-documented Firebase SDKs
   - Strong security guarantees

5. **Scalability**
   - Firebase Auth scales independently
   - No auth-related bottlenecks in Core API

## Setup in Vertical Applications

### Web Application (React Example)

**1. Install Firebase SDK**

```bash
npm install firebase
```

**2. Initialize Firebase**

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

**3. Login Component**

```typescript
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from './config/firebase';

async function login(email: string, password: string) {
  try {
    const userCredential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );
    
    const user = userCredential.user;
    const idToken = await user.getIdToken();
    
    // Store token for API calls (or use Firebase SDK hooks)
    localStorage.setItem('authToken', idToken);
    
    // Token includes custom claims (tenantId, roles)
    const tokenResult = await user.getIdTokenResult();
    console.log('Tenant:', tokenResult.claims.tenantId);
    console.log('Roles:', tokenResult.claims.roles);
    
  } catch (error) {
    console.error('Login failed:', error);
  }
}
```

**4. API Client with Auth**

```typescript
// src/api/client.ts
import { auth } from './config/firebase';

export async function callCoreAPI(
  endpoint: string,
  options: RequestInit = {}
) {
  // Get current user's token
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User not authenticated');
  }
  
  const idToken = await user.getIdToken();
  
  const response = await fetch(
    `https://api.aivio.com/core/v1${endpoint}`,
    {
      ...options,
      headers: {
        ...options.headers,
        'Authorization': `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
    }
  );
  
  if (!response.ok) {
    throw new Error(`API error: ${response.statusText}`);
  }
  
  return response.json();
}

// Usage
const situations = await callCoreAPI('/situations');
```

### React Hook for Auth

```typescript
// src/hooks/useAuth.ts
import { useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from '../config/firebase';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [claims, setClaims] = useState<any>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      
      if (user) {
        const tokenResult = await user.getIdTokenResult();
        setClaims(tokenResult.claims);
      } else {
        setClaims(null);
      }
      
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  return { user, claims, loading };
}

// Usage in component
function Dashboard() {
  const { user, claims, loading } = useAuth();
  
  if (loading) return <div>Loading...</div>;
  if (!user) return <LoginForm />;
  
  return (
    <div>
      <h1>Welcome {user.displayName}</h1>
      <p>Tenant: {claims?.tenantId}</p>
      <p>Roles: {claims?.roles?.join(', ')}</p>
    </div>
  );
}
```

## Core API Responsibilities

While users authenticate directly with Firebase, Core API provides **user management endpoints** for administrative tasks:

### User Management Endpoints

```typescript
// Create a new user (sets custom claims)
POST /core/v1/users
Body: {
  email: "user@shipping.com",
  password: "securepass123",
  displayName: "John Doe",
  roles: ["TENANT_USER"],
  tenantId: "tenant_shipping_123"  // Optional, defaults to caller's tenant
}
Response: {
  uid: "firebase-user-id",
  email: "user@shipping.com",
  tenantId: "tenant_shipping_123",
  roles: ["TENANT_USER"]
}

// Get user information
GET /core/v1/users/:uid

// Update user (change roles, disable account)
PATCH /core/v1/users/:uid
Body: {
  roles: ["TENANT_ADMIN"],
  disabled: false
}

// Delete user
DELETE /core/v1/users/:uid

// Get current authenticated user
GET /core/v1/user/me
```

### Custom Claims

Custom claims are added to Firebase ID tokens to enable:

1. **Tenant Isolation**: `tenantId` claim ensures users only access their tenant's data
2. **Role-Based Access Control**: `roles` array determines permissions

```typescript
// Custom claims structure
{
  tenantId: "tenant_shipping_123",
  roles: ["TENANT_ADMIN", "TENANT_USER"]
}
```

## User Creation Flow

### Initial Setup (One-Time)

When setting up a new vertical application tenant:

```typescript
// 1. Admin creates tenant user via Core API
POST /core/v1/users
Authorization: Bearer <system-admin-token>
Body: {
  email: "admin@shipping.com",
  password: "initial-password",
  displayName: "Shipping Admin",
  roles: ["TENANT_ADMIN"],
  tenantId: "tenant_shipping_123"
}

// 2. Admin receives email to verify and reset password
// 3. Admin logs into shipping app with new credentials
// 4. Admin creates additional users through shipping app UI
```

### Ongoing User Creation

Vertical apps can create users by calling Core API:

```typescript
// In shipping app
async function createShippingUser(email: string, roles: string[]) {
  // Authenticated call to Core API
  const response = await callCoreAPI('/users', {
    method: 'POST',
    body: JSON.stringify({
      email,
      password: generateTemporaryPassword(),
      roles,
      // tenantId inherited from authenticated user
    }),
  });
  
  // Send welcome email with password reset link
  await sendWelcomeEmail(email);
  
  return response;
}
```

## Token Validation in Core API

Core API middleware handles token validation:

```typescript
// src/middleware/auth.ts
export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const token = extractToken(req);
    
    // Verify Firebase ID token
    const decodedToken = await getAuth().verifyIdToken(token);
    
    // Extract custom claims
    const userContext: UserContext = {
      uid: decodedToken.uid,
      email: decodedToken.email!,
      tenantId: decodedToken.tenantId as string,
      roles: (decodedToken.roles as string[]) || [],
    };
    
    // Attach to request
    (req as AuthenticatedRequest).user = userContext;
    
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
```

## Security Considerations

### Token Expiration

- Firebase ID tokens expire after **1 hour**
- Firebase SDKs automatically refresh tokens
- Manual refresh: `await user.getIdToken(true)`

### Token Storage

**Web Apps:**
- Use Firebase SDK's built-in session management (recommended)
- Or store in memory/localStorage (less secure)
- Never store in cookies without HttpOnly flag

**Mobile Apps:**
- Use Firebase SDK's secure storage
- Tokens stored in iOS Keychain / Android KeyStore

### Tenant Isolation

Core API enforces tenant isolation at multiple levels:

1. **Authentication**: Token must include valid `tenantId`
2. **Repository Layer**: All queries scoped to tenant
3. **Firestore Rules**: Server-side validation

```typescript
// Every repository method enforces tenant isolation
const situations = await situationRepo.findAll(tenantId);
// → Only returns data for this tenant
```

### Role-Based Access Control (RBAC)

Use `requireRole` middleware for endpoint protection:

```typescript
router.post(
  '/situations',
  authenticate,
  requireRole(UserRole.TENANT_ADMIN, UserRole.TENANT_USER),
  createSituation
);
// → Only users with TENANT_ADMIN or TENANT_USER can create situations
```

## Multi-Tenant Strategy

### Shared Firebase Project

- **Single Firebase project** (`aivio-core`) for all tenants
- Tenant isolation via custom claims + Firestore security rules
- Cost-effective and simpler to manage

### Custom Claims per Tenant

```typescript
// Tenant A user
{
  uid: "user1",
  tenantId: "tenant_shipping_123",
  roles: ["TENANT_ADMIN"]
}

// Tenant B user
{
  uid: "user2",
  tenantId: "tenant_insurance_456",
  roles: ["TENANT_USER"]
}
```

### Firestore Security Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /tenants/{tenantId}/{document=**} {
      // Users can only access data in their tenant
      allow read, write: if request.auth != null 
                         && request.auth.token.tenantId == tenantId;
    }
  }
}
```

## Testing Authentication

### Unit Tests

Mock Firebase Auth in tests:

```typescript
jest.mock('firebase-admin/auth', () => ({
  getAuth: () => ({
    verifyIdToken: jest.fn().mockResolvedValue({
      uid: 'test-user',
      email: 'test@example.com',
      tenantId: 'test-tenant',
      roles: ['TENANT_USER'],
    }),
  }),
}));
```

### Integration Tests

Use Firebase Admin SDK to create test tokens:

```typescript
import { getAuth } from 'firebase-admin/auth';

// Create test user with custom claims
const testUser = await getAuth().createUser({
  email: 'test@example.com',
  password: 'testpass123',
});

await getAuth().setCustomUserClaims(testUser.uid, {
  tenantId: 'test-tenant',
  roles: ['TENANT_USER'],
});

// Generate token for API calls
const token = await getAuth().createCustomToken(testUser.uid);
```

## Common Scenarios

### Scenario 1: New Vertical Application

1. **Setup**:
   - Add Firebase config to vertical app
   - Install Firebase SDK
   - Create auth service/hooks

2. **Bootstrap**:
   - System admin creates first tenant admin via Core API
   - Tenant admin logs into vertical app
   - Tenant admin creates additional users

3. **Ongoing**:
   - Users authenticate in vertical app
   - Vertical app calls Core API with tokens
   - Core API validates and enforces RBAC

### Scenario 2: External Party Access

For external viewers (e.g., cargo owners viewing shipment status):

1. **Tenant admin creates external user**:
```typescript
POST /core/v1/users
Body: {
  email: "owner@cargo.com",
  roles: ["EXTERNAL_VIEWER"],
  displayName: "Cargo Owner"
}
```

2. **External user logs into portal**:
   - Uses Firebase Auth in portal app
   - Gets read-only access via EXTERNAL_VIEWER role

3. **Core API enforces read-only**:
```typescript
// External viewers can GET but not POST/PATCH/DELETE
router.post('/situations', 
  requireRole(UserRole.TENANT_ADMIN, UserRole.TENANT_USER)
);
```

### Scenario 3: Service-to-Service

For background jobs or integrations:

1. **Create service account user**:
```typescript
POST /core/v1/users
Body: {
  email: "service@system.internal",
  roles: ["SYSTEM"],
  tenantId: "tenant_abc"
}
```

2. **Generate custom token**:
```typescript
const token = await getAuth().createCustomToken(serviceAccountUid);
```

3. **Use token for API calls**:
```typescript
// SYSTEM role has elevated permissions
const response = await fetch('https://api.aivio.com/core/v1/situations', {
  headers: { 'Authorization': `Bearer ${token}` }
});
```

## Summary

| Aspect | Responsibility |
|--------|---------------|
| **User Login** | Vertical app → Firebase Auth SDK |
| **Token Generation** | Firebase Auth |
| **Token Validation** | Core API middleware |
| **User Creation** | Core API (`POST /users`) |
| **Role Assignment** | Core API (custom claims) |
| **Session Management** | Firebase SDK (automatic) |
| **Password Reset** | Firebase Auth (email flow) |
| **RBAC Enforcement** | Core API middleware |
| **Tenant Isolation** | Core API + Firestore rules |

This architecture keeps authentication **simple for vertical apps** while giving Core API **full control over authorization**.
