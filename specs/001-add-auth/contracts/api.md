# API Contracts: Azure Functions API Routes

**Feature**: 001-add-auth
**Base URL**: `/api` (relative to Azure SWA deployment)
**Authentication**: All routes require Azure SWA authentication (enforced by `staticwebapp.config.json`)
**Content-Type**: `application/json` for tree data; `application/octet-stream` for photos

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
  "message": "GitHub API rate limit reached. Try again in {resetSeconds} seconds.",
  "statusCode": 429
}
```

**Caching behavior**:

- Function caches the response in memory with the `sha` as ETag
- Subsequent requests use `If-None-Match` against GitHub; returns cached data on 304
- Cache TTL: none (relies on sha comparison)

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

**Conflict resolution**: Last-write-wins. The function fetches the current `sha`, then PUTs with that `sha`. If the file changed between fetch and PUT, GitHub rejects it; the function retries once with the new `sha`.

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

- Function caches photo blobs in memory keyed by `{filename}:{sha}`
- Returns cached version if sha unchanged
- Response includes `Cache-Control: public, max-age=86400` for browser caching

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

**Response (404 Not Found)**:

```json
{
  "error": "not_found",
  "message": "Photo 'person-abc.webp' not found.",
  "statusCode": 404
}
```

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
- Server logs warnings at 80% of hourly GitHub limit (4000 requests)
