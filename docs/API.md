# API Reference

Base URL: `/core/v1`

All endpoints require Firebase ID token authentication via `Authorization: Bearer <token>` header.

**Interactive Documentation**: [http://localhost:3000/api-docs](http://localhost:3000/api-docs) (Swagger UI)

## Authentication

Users authenticate directly with Firebase Auth in vertical applications, then call Core API with Firebase ID tokens. See [AUTHENTICATION.md](./AUTHENTICATION.md) for details.

### Get Current User Context
```
GET /user/me
```

Returns the authenticated user's context including tenant ID and roles.

**Response:**
```json
{
  "uid": "firebase-user-id",
  "email": "user@example.com",
  "tenantId": "tenant_abc123",
  "roles": ["TENANT_ADMIN", "TENANT_USER"]
}
```

---

## User Management

Administrative endpoints for managing users within a tenant. Only accessible by `TENANT_ADMIN` or `SYSTEM` roles.

### Create User
```
POST /users
Roles: TENANT_ADMIN, SYSTEM
```

Creates a Firebase Auth user and sets custom claims (tenantId, roles).

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "minimum8chars",
  "displayName": "John Doe",
  "roles": ["TENANT_USER"],
  "tenantId": "tenant_abc123"  // Optional, defaults to caller's tenant
}
```

**Response:**
```json
{
  "uid": "firebase-user-id",
  "email": "user@example.com",
  "displayName": "John Doe",
  "tenantId": "tenant_abc123",
  "roles": ["TENANT_USER"]
}
```

### Get User
```
GET /users/:uid
Roles: All authenticated users (within same tenant)
```

Retrieves user information including custom claims.

**Response:**
```json
{
  "uid": "firebase-user-id",
  "email": "user@example.com",
  "displayName": "John Doe",
  "disabled": false,
  "emailVerified": true,
  "tenantId": "tenant_abc123",
  "roles": ["TENANT_USER"],
  "metadata": {
    "creationTime": "2026-01-15T10:30:00Z",
    "lastSignInTime": "2026-02-05T14:22:00Z"
  }
}
```

### Update User
```
PATCH /users/:uid
Roles: TENANT_ADMIN, SYSTEM
```

Updates user profile and/or roles.

**Request Body:**
```json
{
  "displayName": "Jane Doe",
  "roles": ["TENANT_ADMIN", "TENANT_USER"],
  "disabled": false
}
```

### Delete User
```
DELETE /users/:uid
Roles: TENANT_ADMIN, SYSTEM
```

Deletes a user from Firebase Auth. Cannot delete your own account.

**Response:**
```json
{
  "message": "User deleted successfully",
  "uid": "firebase-user-id"
}
```

---

## Situations

Situations represent decision contexts that need human input.

### Create Situation
```
POST /situations
Roles: BROKER_ADMIN, BROKER_USER
```

**Request Body:**
```json
{
  "type": "string (required)",
  "title": "string (required)",
  "description": "string (optional)",
  "metadata": {
    "key": "value"
  }
}
```

**Response:** `201 Created`
```json
{
  "id": "string (UUID)",
  "tenantId": "string (UUID)",
  "type": "string",
  "title": "string",
  "status": "open",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  "metadata": {}
}
```

### List Situations
```
GET /situations?type={type}&status={open|closed}&limit={number}&offset={number}
```

**Query Parameters:**
- `type` (optional): Filter by situation type
- `status` (optional): Filter by status (open/closed)
- `limit` (optional): Results per page (max 100)
- `offset` (optional): Pagination offset

**Response:** `200 OK`
```json
{
  "items": [ /* situations */ ],
  "hasMore": true,
  "nextCursor": "string"
}
```

### Get Situation
```
GET /situations/:id
```

**Response:** `200 OK` or `404 Not Found`

### Update Situation
```
PATCH /situations/:id
Roles: BROKER_ADMIN, BROKER_USER
```

**Request Body:**
```json
{
  "title": "string (optional)",
  "description": "string (optional)",
  "metadata": {} (optional)
}
```

**Response:** `200 OK` or `404 Not Found`

---

## Observations

Observations are immutable information pieces linked to situations.

### Create Observation
```
POST /observations
Roles: BROKER_ADMIN, BROKER_USER
```

**Request Body:**
```json
{
  "situationId": "string (UUID, required)",
  "sourceType": "email|manual|api|webhook|file_upload|system (required)",
  "sourceRef": "string (required)",
  "timestamp": "ISO-8601 (optional, defaults to now)",
  "rawText": "string (required)",
  "rawPayload": {} (optional),
  "attachments": ["string"] (optional)
}
```

**Response:** `201 Created`

### List Observations for Situation
```
GET /observations/situations/:situationId?limit={number}&offset={number}
```

**Response:** `200 OK`

---

## Decisions

Decisions record human choices made in response to situations.

### Create Decision
```
POST /decisions
Roles: BROKER_ADMIN, BROKER_USER
```

**Request Body:**
```json
{
  "situationId": "string (UUID, required)",
  "contextType": "string (required)",
  "contextRef": "string (UUID, required)",
  "action": "string (required)",
  "reasons": ["string"] (optional),
  "note": "string (optional)",
  "timestamp": "ISO-8601 (optional)"
}
```

Note: `actorUserId` is automatically filled from the authenticated user.

**Response:** `201 Created`

### List Decisions for Situation
```
GET /decisions/situations/:situationId?limit={number}&offset={number}
```

**Response:** `200 OK`

---

## Agent Runs

Agent runs track AI/ML agent executions.

### Create Agent Run
```
POST /agent-runs
Roles: BROKER_ADMIN, BROKER_USER
```

**Request Body:**
```json
{
  "agentName": "string (required)",
  "inputRefs": ["string (UUID)"] (optional),
  "outputJson": {} (optional),
  "trace": {} (optional)
}
```

**Response:** `201 Created`

### List Agent Runs
```
GET /agent-runs?agentName={name}&status={pending|running|success|failed|partial}&limit={number}&offset={number}
```

**Query Parameters:**
- `agentName` (optional): Filter by agent name
- `status` (optional): Filter by status
- `limit` (optional): Results per page (max 100)
- `offset` (optional): Pagination offset

**Response:** `200 OK`

### Get Agent Run
```
GET /agent-runs/:id
```

**Response:** `200 OK` or `404 Not Found`

---

## Error Responses

All endpoints may return:

**400 Bad Request** - Invalid input
```json
{
  "error": "Validation error message"
}
```

**401 Unauthorized** - Missing or invalid token
```json
{
  "error": "Unauthorized"
}
```

**403 Forbidden** - Insufficient permissions
```json
{
  "error": "Forbidden: insufficient permissions"
}
```

**404 Not Found** - Resource not found
```json
{
  "error": "Resource not found"
}
```

**500 Internal Server Error** - Server error
```json
{
  "error": "Internal server error"
}
```

---

## Tenant Isolation

All resources are automatically isolated by tenant. Users can only access resources within their own tenant, as determined by the `tenantId` in their Firebase token custom claims.

## Role-Based Access Control (RBAC)

Core uses domain-agnostic roles:

- **TENANT_ADMIN**: Full access to all tenant operations (create, read, update)
- **TENANT_USER**: Can create and update resources within tenant
- **EXTERNAL_VIEWER**: Read-only access to assigned resources
- **SYSTEM**: Service account role for system operations

Mutation operations (POST, PATCH, DELETE) require **TENANT_ADMIN** or **TENANT_USER** roles.

### Role Mapping for Verticals

Verticals map their domain-specific roles to core roles via Firebase custom claims:

**Shipping Vertical:**
```javascript
// When creating user in shipping vertical
await admin.auth().setCustomUserClaims(userId, {
  tenantId: 'broker-xyz',
  roles: ['TENANT_ADMIN'],  // Broker admin
  domain: 'shipping',
  domainRoles: ['BROKER_ADMIN']  // Optional: keep for vertical logic
});
```

**Insurance Vertical:**
```javascript
// When creating user in insurance vertical  
await admin.auth().setCustomUserClaims(userId, {
  tenantId: 'insurer-abc',
  roles: ['TENANT_USER'],  // Claims adjuster
  domain: 'insurance',
  domainRoles: ['ADJUSTER_USER']
});
```

**Example Mappings:**

| Vertical | Domain Role | Core Role |
|----------|-------------|-----------|
| Shipping | BROKER_ADMIN | TENANT_ADMIN |
| Shipping | BROKER_USER | TENANT_USER |
| Shipping | OWNER_VIEWER | EXTERNAL_VIEWER |
| Shipping | CHARTERER_VIEWER | EXTERNAL_VIEWER |
| Insurance | ADJUSTER_ADMIN | TENANT_ADMIN |
| Insurance | ADJUSTER_USER | TENANT_USER |
| Insurance | CLAIMANT_VIEWER | EXTERNAL_VIEWER |
