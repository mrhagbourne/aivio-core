# Testing the Aivio SDK

## Quick Smoke Test

Verify the SDK builds and structure is correct:

```bash
cd sdk
npm run test:smoke
```

This runs without Firebase/API and just checks imports work.

## Integration Test with Core API

Test the SDK against a running Core API:

### Prerequisites

1. **Start the Core API**:
   ```bash
   cd ..
   npm run dev
   ```

2. **Create a test user** (using curl or Postman):
   ```bash
   # First, you need a SYSTEM user token, or manually add a user in Firebase Console
   # For now, create via Firebase Console or use the users endpoint with proper auth
   ```

3. **Set up environment**:
   ```bash
   cd sdk/examples
   cp .env.example .env
   # Edit .env with your Firebase config and test user credentials
   ```

### Run Integration Test

```bash
cd sdk
npm run test:example
```

Expected output:
```
🚀 Initializing Aivio SDK Example

1. Initializing Firebase...
2. Signing in...
✓ Signed in as test@example.com

3. Initializing Aivio Client...
✓ Connected to http://localhost:3000

4. Getting current user info...
✓ User: test@example.com
  - Tenant: tenant-123
  - Roles: VIEWER, EDITOR

5. Creating a situation...
✓ Created situation: sit_abc123

... (more tests)

✅ All tests passed! SDK is working correctly.
```

## Manual Testing in a React App

1. **Create a test React app**:
   ```bash
   npx create-react-app test-app --template typescript
   cd test-app
   npm install firebase
   ```

2. **Link the SDK**:
   ```bash
   # In sdk directory
   npm link
   
   # In test-app directory
   npm link @aivio/sdk
   ```

3. **Use the SDK**:
   ```typescript
   // src/App.tsx
   import { AivioClient } from '@aivio/sdk';
   import { initializeApp } from 'firebase/app';
   import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
   import { useEffect, useState } from 'react';

   const firebaseConfig = {
     apiKey: "your-api-key",
     authDomain: "aivio-core.firebaseapp.com",
     projectId: "aivio-core",
   };

   const app = initializeApp(firebaseConfig);
   const auth = getAuth(app);

   function App() {
     const [client, setClient] = useState<AivioClient | null>(null);
     const [situations, setSituations] = useState([]);

     useEffect(() => {
       signInWithEmailAndPassword(auth, 'test@example.com', 'password')
         .then(() => {
           const aivio = new AivioClient({
             baseURL: 'http://localhost:3000',
             auth
           });
           setClient(aivio);
           return aivio.situations.list({ limit: 10 });
         })
         .then(data => setSituations(data.items));
     }, []);

     return (
       <div>
         <h1>Situations: {situations.length}</h1>
         {/* ... */}
       </div>
     );
   }
   ```

## Testing Individual Resources

### Test Situations API
```typescript
const situation = await client.situations.create({
  title: 'Test',
  description: 'Test situation'
});

const retrieved = await client.situations.get(situation.id);
console.log('Retrieved:', retrieved);

const list = await client.situations.list({ limit: 5 });
console.log('List:', list.items);
```

### Test Observations API
```typescript
const obs = await client.observations.create({
  situationId: 'sit_123',
  type: 'data',
  content: 'Test observation'
});
```

### Test Decisions API
```typescript
const decision = await client.decisions.create({
  situationId: 'sit_123',
  title: 'Test Decision',
  priority: 'high'
});
```

## Testing Error Handling

```typescript
try {
  await client.situations.get('nonexistent-id');
} catch (error) {
  console.log('404 error handled correctly');
}

try {
  // Without authentication
  await client.situations.list();
} catch (error) {
  console.log('401 error handled correctly');
}
```

## Unit Tests (TODO)

To add proper unit tests:

```bash
npm install --save-dev jest @types/jest ts-jest
```

Create `jest.config.js` and add tests in `src/__tests__/`
