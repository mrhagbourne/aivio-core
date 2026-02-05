# Publishing the Aivio SDK

This guide explains how to make the SDK available to vertical apps in different repositories.

## Option 1: GitHub Packages (Recommended for Private Repos)

### One-Time Setup

1. **Build and publish the SDK**:
   ```bash
   cd sdk
   npm run build
   npm publish
   ```

2. **Authenticate to GitHub Packages** (in vertical app repo):
   ```bash
   # Create .npmrc in vertical app root
   echo "@aivio:registry=https://npm.pkg.github.com" >> .npmrc
   
   # Create GitHub Personal Access Token (PAT) with read:packages scope
   # Add to .npmrc:
   echo "//npm.pkg.github.com/:_authToken=YOUR_GITHUB_TOKEN" >> .npmrc
   ```

### Install in Vertical App

```bash
npm install @aivio/sdk firebase
```

## Option 2: Git Dependency (Simplest)

### Publish to GitHub

From aivio-core repo:
```bash
cd sdk
git add .
git commit -m "chore: SDK v0.1.0"
git tag sdk-v0.1.0
git push origin main --tags
```

### Install in Vertical App

Add to your vertical app's `package.json`:
```json
{
  "dependencies": {
    "@aivio/sdk": "github:mrhagbourne/aivio-core#sdk-v0.1.0"
  }
}
```

Or install directly:
```bash
npm install github:mrhagbourne/aivio-core#sdk-v0.1.0
```

**Pros:**
- No authentication needed for public repos
- Simple tagging system for versions
- Direct from source

**Cons:**
- Installs entire repo (including Core API code)
- Slower than npm registry

## Option 3: npm Public Registry

If you want the SDK to be public:

```bash
cd sdk
npm login
npm publish --access public
```

Then in vertical apps:
```bash
npm install @aivio/sdk
```

## Option 4: Separate SDK Repository (Best for Long-term)

Create a new repo `aivio-sdk`:

```bash
# Copy SDK to new repo
git clone https://github.com/mrhagbourne/aivio-sdk
cd aivio-sdk
cp -r ../aivio-core/sdk/* .
git add .
git commit -m "Initial SDK commit"
git push
```

Then publish to GitHub Packages or npm from there.

## Updating the SDK

### Version Bump
```bash
cd sdk
npm version patch  # or minor, major
git add .
git commit -m "chore: bump version to $(node -p 'require(\"./package.json\").version')"
git tag sdk-v$(node -p 'require("./package.json").version')
git push origin main --tags
```

### In Vertical App
```bash
npm update @aivio/sdk
# or
npm install @aivio/sdk@latest
```

## Recommended Approach

**For now (development):** Use Option 2 (Git dependency)
- Fast to set up
- No authentication hassles
- Easy to iterate

**For production:** Use Option 1 (GitHub Packages) or Option 4 (Separate repo)
- Professional package management
- Proper versioning
- Cleaner dependencies

## Example Usage in Vertical App

**package.json:**
```json
{
  "name": "ship-broker-app",
  "dependencies": {
    "@aivio/sdk": "github:mrhagbourne/aivio-core#sdk-v0.1.0",
    "firebase": "^10.14.1",
    "react": "^18.2.0"
  }
}
```

**src/lib/aivio.ts:**
```typescript
import { AivioClient } from '@aivio/sdk';
import { getAuth } from 'firebase/auth';

const auth = getAuth();

export const aivio = new AivioClient({
  baseURL: process.env.REACT_APP_AIVIO_API_URL || 'https://api.aivio.com',
  auth
});
```

**src/App.tsx:**
```typescript
import { aivio } from './lib/aivio';

function ShipmentList() {
  const [situations, setSituations] = useState([]);

  useEffect(() => {
    aivio.situations.list({ limit: 10 })
      .then(data => setSituations(data.items));
  }, []);

  return <div>{/* ... */}</div>;
}
```
