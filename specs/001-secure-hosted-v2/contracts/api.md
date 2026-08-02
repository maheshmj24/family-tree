---
title: Secure Hosted V2 API Contracts
description: As-built owner authorization and tree and photo endpoint contracts for managed Azure Functions
ms.date: 2026-08-02
ms.topic: reference
---

## Common Contract

The base URL is `/api`. Tree requests and responses use `application/json`.
Successful photo reads return `image/webp`.

Every endpoint requires the custom `owner` role through
`staticwebapp.config.json`. Every Function also validates the Static Web Apps
principal before reading request data or accessing GitHub. The principal must
match the configured provider and owner user ID and include both `authenticated`
and `owner` roles.

Authorization failures use the common error shape:

| Status | Error                          | Condition                              |
| ------ | ------------------------------ | -------------------------------------- |
| 401    | `unauthorized`                 | Client principal is missing or invalid |
| 403    | `forbidden`                    | Principal is not the configured owner  |
| 503    | `authorization_not_configured` | `OWNER_USER_ID` is absent              |

---

## GET /api/tree

Load the family tree data from the GitHub repository.

**Request**:

```http
GET /api/tree
```

No request body. Authentication is handled by Azure SWA platform cookie.

**Response (200 OK)**:

```json
{
  "data": {
    "people": [...],
    "relationships": [...]
  },
  "meta": {
    "sha": "abc123def456...",
    "lastModified": "2026-05-27T10:30:00Z"
  }
}
```

**Response (502 Bad Gateway)** — GitHub API unavailable:

```json
{
  "error": "github_api_error",
  "message": "Unable to fetch family tree from GitHub. Please try again later.",
  "statusCode": 502
}
```

**Response (429 Too Many Requests)** — Rate limited:

```json
{
  "error": "rate_limited",
  "message": "GitHub API rate limit reached. Try again later.",
  "statusCode": 429
}
```

**Caching behavior**:

- Function caches content, blob SHA, and GitHub's HTTP `ETag` header in memory
- Subsequent requests send the ETag in `If-None-Match`
- An HTTP 304 reuses cached content
- Function instance recycling may discard the cache

---

## PUT /api/tree

Save the family tree data to the GitHub repository.

**Request**:

```http
PUT /api/tree
Content-Type: application/json
```

```json
{
  "data": {
    "people": [...],
    "relationships": [...]
  }
}
```

**Response (200 OK)**:

```json
{
  "success": true,
  "meta": {
    "sha": "newsha789...",
    "commitUrl": "https://github.com/owner/repo/commit/abc123"
  }
}
```

**Response (502 Bad Gateway)** — GitHub API error:

```json
{
  "error": "github_api_error",
  "message": "Failed to save family tree to GitHub.",
  "statusCode": 502
}
```

**Response (413 Payload Too Large)** — File exceeds 100MB:

```json
{
  "error": "file_too_large",
  "message": "Family tree data exceeds GitHub's 100MB file size limit.",
  "statusCode": 413
}
```

**Conflict resolution**: Last-write-wins. The function fetches the current `sha`,
then PUTs with that `sha`. If the file changed between fetch and PUT, GitHub
rejects it; the function retries once with the new `sha`.

**Commit message format**: `Update family-tree.json via Family Tree App`

---

## GET /api/photos/:filename

Retrieve a photo from the GitHub repository.

**Request**:

```http
GET /api/photos/person-abc.webp
```

**Response (200 OK)**:

```http
Content-Type: image/webp
Content-Length: 48230

<binary photo data>
```

**Response (404 Not Found)**:

```json
{
  "error": "not_found",
  "message": "Photo 'person-abc.webp' not found.",
  "statusCode": 404
}
```

**Caching behavior**:

- Function caches photo content, blob SHA, and GitHub's HTTP ETag by path
- The binary cache is bounded to 100 entries
- An HTTP 304 from GitHub reuses the cached photo
- The browser response uses `Cache-Control: private, no-cache`

---

## PUT /api/photos/:filename

Upload or update a photo in the GitHub repository.

**Request**:

```http
PUT /api/photos/person-abc.webp
Content-Type: image/webp

<binary photo data>
```

**Constraints**:

- Max file size: 50KB (enforced server-side)
- Accepted content types: `image/webp` only
- Filename must match pattern: `[a-z0-9-]+\.webp`

**Response (200 OK)**:

```json
{
  "success": true,
  "filename": "person-abc.webp",
  "meta": {
    "sha": "photoshadef...",
    "size": 48230
  }
}
```

**Response (413 Payload Too Large)**:

```json
{
  "error": "file_too_large",
  "message": "Photo exceeds 50KB limit. Please optimize before uploading.",
  "statusCode": 413
}
```

**Response (400 Bad Request)** — Invalid content type:

```json
{
  "error": "invalid_content_type",
  "message": "Only image/webp photos are accepted.",
  "statusCode": 400
}
```

**Commit message format**: `Add/Update photo: {filename} via Family Tree App`

---

## DELETE /api/photos/:filename

Delete a photo from the GitHub repository.

**Request**:

```http
DELETE /api/photos/person-abc.webp
```

**Response (200 OK)**:

```json
{
  "success": true,
  "filename": "person-abc.webp"
}
```

Deleting an already absent photo is idempotent and returns HTTP 200.

**Commit message format**: `Delete photo: {filename} via Family Tree App`

---

## Authentication Endpoints (Platform-managed)

These are provided by Azure SWA and require no custom code:

| Endpoint              | Purpose                                  |
| --------------------- | ---------------------------------------- |
| `/.auth/login/github` | Initiates GitHub OAuth flow              |
| `/.auth/logout`       | Clears session cookie                    |
| `/.auth/me`           | Returns current user's `clientPrincipal` |

**Client usage**:

```typescript
// Check if authenticated
const response = await fetch('/.auth/me');
const { clientPrincipal } = await response.json();
// clientPrincipal is null if not authenticated

// Login
window.location.href = '/.auth/login/github?post_login_redirect_uri=/';

// Logout
window.location.href = '/.auth/logout?post_logout_redirect_uri=/';
```

---

## Error Contract

All error responses follow this shape:

```typescript
type ApiErrorResponse = {
  error: string; // Machine-readable code (snake_case)
  message: string; // Human-readable message (display to user)
  statusCode: number; // HTTP status code (matches response status)
};
```

## Rate Limiting

- GitHub API: 5000 requests/hour per PAT
- Azure Functions free tier: 1M executions/month
- No client-side rate limiting needed for single-user scenario
- Tree reads and writes translate detected GitHub rate-limit failures to HTTP 429
- Other upstream GitHub failures return HTTP 502
