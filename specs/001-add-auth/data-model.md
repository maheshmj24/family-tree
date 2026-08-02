# Data Model: Feature-Flagged Authentication & Hosted Access

**Feature**: 001-add-auth
**Date**: 2026-05-27
**Source**: spec.md Key Entities + research.md findings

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

## New Entities

### AuthUser

Represents the authenticated user from Azure SWA's `/.auth/me` endpoint.

```typescript
type AuthUser = {
  identityProvider: 'github';
  userId: string; // Azure SWA user ID (opaque)
  userDetails: string; // GitHub username
  userRoles: string[]; // ['authenticated', 'anonymous']
};
```

**Source**: Azure SWA `clientPrincipal` object
**Lifecycle**: Created on login, cleared on logout
**Validation**: `identityProvider` must be `'github'`; `userRoles` must include `'authenticated'`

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

### GitHubFileMetadata

Internal type used by the Azure Function to track GitHub file state for caching and last-write-wins.

```typescript
type GitHubFileMetadata = {
  sha: string; // Git blob SHA (used for ETag caching and update operations)
  path: string; // File path in repo (e.g., "family-tree.json" or "photos/abc.webp")
  lastFetched: number; // Timestamp of last fetch (for cache TTL)
};
```

**Source**: GitHub Contents API response
**Lifecycle**: Updated on every read/write operation
**Storage**: In-memory within Azure Function instance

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

- `'not_authenticated'` (401)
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
                   [Error/Cached]           [Saving] ──success──▶ [Ready]
                          │                      │
                    retry/refresh            API error
                          │                      │
                          ▼                      ▼
                      [Loading]          [Error - unsaved changes]
```
