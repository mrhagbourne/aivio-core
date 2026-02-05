# Firebase Setup Guide

## Firebase Project Created: `aivio-core`

Follow these steps to complete the Firebase configuration.

---

## 1. Download Service Account Key

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select your project: **aivio-core**
3. Click the **gear icon** (⚙️) → **Project Settings**
4. Go to **Service Accounts** tab
5. Click **Generate New Private Key**
6. Save the JSON file as `service-account.json` in the project root
7. **Add to .gitignore** (already done - verify it's there)

```bash
# Verify service-account.json is ignored
cat .gitignore | grep service-account
```

---

## 2. Enable Required Services

### Firestore Database
1. In Firebase Console, go to **Build** → **Firestore Database**
2. Click **Create Database**
3. Choose **Production mode** (we'll add security rules later)
4. Select location: **us-central** (or your preferred region)
5. Click **Enable**

### Authentication
1. Go to **Build** → **Authentication**
2. Click **Get Started**
3. Enable **Email/Password** sign-in method (for testing)
4. You'll add custom claims for `tenantId` and `roles` later via Admin SDK

### Cloud Pub/Sub (for Phase 7)
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Select project: **aivio-core**
3. Enable **Cloud Pub/Sub API**
4. Create topics:
   - `core.observation.created`
   - `core.decision.created`
   - `core.agentrun.completed`

---

## 3. Configure Firestore Security Rules

Deploy these rules to enable tenant isolation:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Helper function to get user's tenant from token
    function getUserTenant() {
      return request.auth.token.tenantId;
    }
    
    // Helper function to check if user is authenticated
    function isAuthenticated() {
      return request.auth != null;
    }
    
    // Helper function to check roles
    function hasRole(role) {
      return isAuthenticated() && 
             request.auth.token.roles.hasAny([role]);
    }
    
    // Tenant isolation - all data scoped by tenant
    match /tenants/{tenantId}/{document=**} {
      // Users can only access their own tenant's data
      allow read: if isAuthenticated() && getUserTenant() == tenantId;
      
      // Only broker roles can write
      allow write: if isAuthenticated() && 
                      getUserTenant() == tenantId &&
                      (hasRole('BROKER_ADMIN') || hasRole('BROKER_USER'));
    }
  }
}
```

Deploy via Firebase CLI:
```bash
firebase deploy --only firestore:rules
```

---

## 4. Create Test User with Custom Claims

Create a test user and set custom claims:

```typescript
// Script: scripts/create-test-user.ts
import * as admin from 'firebase-admin';

admin.initializeApp({
  credential: admin.credential.cert('./service-account.json')
});

async function createTestUser() {
  // Create user
  const user = await admin.auth().createUser({
    email: 'broker@test.com',
    password: 'testpass123',
    displayName: 'Test Broker'
  });
  
  console.log('Created user:', user.uid);
  
  // Set custom claims
  await admin.auth().setCustomUserClaims(user.uid, {
    tenantId: 'test-tenant-001',
    roles: ['BROKER_ADMIN']
  });
  
  console.log('Custom claims set');
  
  // Generate custom token for testing
  const token = await admin.auth().createCustomToken(user.uid);
  console.log('Test token:', token);
}

createTestUser();
```

Run it:
```bash
npx ts-node scripts/create-test-user.ts
```

---

## 5. Test the API

### Start the server
```bash
npm run dev
```

### Test health endpoint
```bash
curl http://localhost:3000/health
```

### Get ID token (for authenticated requests)
Use Firebase Auth REST API or your test script to get an ID token.

### Test authenticated endpoint
```bash
curl -H "Authorization: Bearer YOUR_ID_TOKEN" \
     http://localhost:3000/core/v1/user/me
```

### Create a situation
```bash
curl -X POST http://localhost:3000/core/v1/situations \
  -H "Authorization: Bearer YOUR_ID_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "type": "test.situation",
    "title": "Test Situation",
    "metadata": {"test": true}
  }'
```

---

## 6. Environment Variables

Your `.env` file should now have:

```bash
# Firebase Configuration
FIREBASE_PROJECT_ID=aivio-core
GOOGLE_APPLICATION_CREDENTIALS=./service-account.json

# Google Cloud Platform
GCP_PROJECT_ID=aivio-core

# API Configuration
PORT=3000
NODE_ENV=development
```

---

## 7. Deploy to Cloud Run (Later)

When ready to deploy:

1. Build Docker image:
```bash
docker build -t gcr.io/aivio-core/aivio-core-api .
```

2. Push to GCR:
```bash
docker push gcr.io/aivio-core/aivio-core-api
```

3. Deploy to Cloud Run:
```bash
gcloud run deploy aivio-core-api \
  --image gcr.io/aivio-core/aivio-core-api \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars FIREBASE_PROJECT_ID=aivio-core
```

---

## Troubleshooting

### "Firebase project not found"
- Verify `FIREBASE_PROJECT_ID=aivio-core` in `.env`
- Check service account has correct project ID

### "Permission denied"
- Verify service account has Firestore Admin role
- Go to IAM & Admin in GCP Console
- Add role: **Cloud Datastore User**

### "Custom claims not working"
- Claims are set server-side via Admin SDK
- User must sign out and back in for new claims to take effect
- Or generate a new custom token

---

## Next Steps

✅ Service account downloaded  
✅ Firestore enabled  
✅ Authentication enabled  
✅ Security rules deployed  
✅ Test user created  
✅ API tested locally  

**Ready for Phase 7: Event Bus (Pub/Sub)** 🚀
