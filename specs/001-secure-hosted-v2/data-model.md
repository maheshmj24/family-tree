---
title: Secure Hosted V2 Data Model
description: As-built domain, authorization, storage-provider, cache, and API error types
ms.date: 2026-08-02
ms.topic: reference
---

## Scope

This model reflects the implemented secure hosted V2 behavior. The original
design model remains visible in Git history and the `original-` planning records.

## Existing Entities (Unchanged)

These entities already exist and require no modification:

### Person

```typescript
type Person = {
  id: string;
  displayName: string;
  fullName?: string;
  nickname?: string;
  gender: 'male' | 'female' | 'other';
  birthDate?: string;
  deathDate?: string;
  alive?: boolean;
  notes?: string;
  avatar?: string; // Filename: "photos/{id}.webp"
  createdAt?: string;
  updatedAt?: string;
};
```

### Relationship

```typescript
type Relationship = {
  id: string;
  fromId: string;
  toId: string;
  type: RelationshipType;
  metadata?: Record<string, unknown>;
};
```

### ProjectData

```typescript
type ProjectData = {
  people: Person[];
  relationships: Relationship[];
};
```

## Hosted Entities

### AuthUser

Represents the authenticated user from Azure SWA's `/.auth/me` endpoint.

```typescript
type AuthUser = {
  identityProvider: 'github';
  userId: string; // Azure SWA user ID (opaque)
  userDetails: string; // GitHub username
  userRoles: string[]; // Includes 'authenticated' and, for the owner, 'owner'
};
```

**Source**: Azure SWA `clientPrincipal` object
**Lifecycle**: Created on login, cleared on logout
**Browser validation**: A non-null principal indicates a signed-in session.
**Function authorization**: Provider and user ID must match owner settings, and
roles must include both `authenticated` and `owner`.

### AppMode

Build-time configuration determining operating mode.

```typescript
type AppMode = 'local' | 'hosted';
```

**Source**: `import.meta.env.VITE_MODE`
**Lifecycle**: Immutable after build
**Default**: `'local'` (when env var not set)

### StorageProvider (Interface)

Abstraction over data access — implemented by local and hosted adapters.

```typescript
interface StorageProvider {
  loadProject(): Promise<ProjectData>;
  saveProject(data: ProjectData): Promise<void>;
  loadPhoto(filename: string): Promise<string | null>; // Returns data URL or null
  savePhoto(filename: string, blob: Blob): Promise<string>; // Returns stored filename
  deletePhoto(filename: string): Promise<void>;
  isAvailable(): boolean;
}
```

**Implementations**:

- `LocalStorageProvider`: Wraps existing `storage.ts` File System Access API calls
- `GitHubStorageProvider`: Calls Azure Functions API routes (`/api/tree`, `/api/photos/:name`)

### Function Cache Entries

Internal types used by managed Functions for conditional GitHub reads.

```typescript
type CacheEntry = {
  sha: string;
  content: string;
  etag?: string; // Real HTTP ETag returned by GitHub
};

type BinaryCacheEntry = {
  sha: string;
  content: Buffer;
  etag?: string;
};
```

**Source**: GitHub Contents API response
**Lifecycle**: Updated on every read/write operation
**Storage**: In-memory within Azure Function instance
**Bound**: Binary cache retains at most 100 entries

### ApiError

Standardized error response from Azure Functions API.

```typescript
type ApiError = {
  error: string; // Machine-readable error code
  message: string; // Human-readable description
  statusCode: number; // HTTP status code
};
```

**Error codes**:

- `'unauthorized'` (401)
- `'forbidden'` (403)
- `'authorization_not_configured'` (503)
- `'invalid_request'` (400)
- `'invalid_filename'` (400)
- `'invalid_content_type'` (400)
- `'github_api_error'` (502)
- `'rate_limited'` (429)
- `'file_too_large'` (413)
- `'not_found'` (404)

## Entity Relationships

```text
┌─────────────┐
│  AppMode    │ ──determines──▶ ┌──────────────────┐
│ local|hosted│                  │ StorageProvider   │
└─────────────┘                  │ (interface)       │
                                 └────────┬─────────┘
                          ┌───────────────┼───────────────┐
                          ▼               ▼               │
              ┌───────────────┐  ┌──────────────────┐     │
              │ LocalStorage  │  │ GitHubStorage    │     │
              │ Provider      │  │ Provider         │     │
              └───────┬───────┘  └────────┬─────────┘     │
                      │                   │               │
                      ▼                   ▼               │
              ┌───────────────┐  ┌──────────────────┐     │
              │ File System   │  │ Azure Functions  │     │
              │ Access API    │  │ API (/api/*)     │     │
              └───────────────┘  └────────┬─────────┘     │
                                          │               │
                                          ▼               │
                                 ┌──────────────────┐     │
                                 │ GitHub Contents  │     │
                                 │ API (private repo)│    │
                                 └──────────────────┘     │
                                                          │
┌─────────────┐                                           │
│  AuthUser   │ ──guards access to──▶────────────────────┘
│ (hosted only)│
└─────────────┘
```

## State Transitions

### Authentication State (hosted mode only)

```text
[Unauthenticated] ──navigate to app──▶ [Redirected to /.auth/login/github]
                                                    │
                                            GitHub OAuth flow
                                                    │
                                                    ▼
                               [Authenticated] ◀── SWA sets cookie
                                    │
                          ┌─────────┼─────────┐
                          │                   │
                     click logout      session expires
                          │                   │
                          ▼                   ▼
                  [Unauthenticated]   [Unauthenticated]
```

### Data Loading State (hosted mode)

```text
[Idle] ──app mount──▶ [Loading] ──success──▶ [Ready]
                          │                      │
                     API error              save triggered
                          │                      │
                          ▼                      ▼
          [Error]               [Saving] ──success──▶ [Ready]
                          │                      │
                    retry/refresh            API error
                          │                      │
                          ▼                      ▼
                      [Loading]          [Error - unsaved changes]
```
