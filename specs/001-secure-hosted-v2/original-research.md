---
title: Original Hosted Access Research
description: Historical May 2026 option analysis retained for decision traceability
ms.date: 2026-05-27
ms.topic: reference
---

<!-- markdownlint-disable-file MD013 -->

## Historical Status

This research records the initial decisions and assumptions. Some configuration,
caching, and mobile claims were refined during implementation. See
[Secure Hosted Family Tree V2](spec.md) for current behavior.

**Feature**: 001-add-auth
**Date**: 2026-05-27
**Purpose**: Resolve all technical unknowns before design phase

## 1. Azure Static Web Apps — Built-in Authentication

**Decision**: Use Azure SWA's built-in GitHub authentication provider

**Rationale**:

- Zero custom code for OAuth flow — platform handles login, token exchange, and session cookies
- `/.auth/login/github` endpoint initiates OAuth; `/.auth/me` returns user identity
- Secure httpOnly cookies managed by platform — no token handling in client code
- `staticwebapp.config.json` controls route-level auth requirements
- Free tier includes authentication at no cost

**How it works**:

1. User navigates to app → SWA checks auth via cookie
2. Unauthenticated → redirect to `/.auth/login/github`
3. GitHub OAuth flow completes → SWA sets session cookie
4. Authenticated requests include user principal in `x-ms-client-principal` header (available to API)
5. `/.auth/me` returns `{ clientPrincipal: { identityProvider, userId, userDetails, userRoles } }`

**Configuration** (`staticwebapp.config.json`):

```json
{
  "routes": [
    { "route": "/api/*", "allowedRoles": ["authenticated"] },
    { "route": "/*", "allowedRoles": ["authenticated"] }
  ],
  "responseOverrides": {
    "401": { "redirect": "/.auth/login/github", "statusCode": 302 }
  }
}
```

**Alternatives considered**:

- Auth0: Free tier exists but adds external dependency and complexity
- Firebase Auth: Google ecosystem lock-in, not aligned with Azure preference
- Custom OAuth proxy: Unnecessary since SWA provides it natively

## 2. Azure Functions API for GitHub Repository Access

**Decision**: Use Azure Functions (managed, included with SWA free tier) as API layer for GitHub Contents API

**Rationale**:

- SWA automatically deploys `api/` folder as managed Azure Functions
- Node.js 20 runtime with TypeScript support
- GitHub PAT stored as application setting (env var) — never in browser
- Cold start acceptable for personal use (~1-2s first request, warm thereafter)
- Free tier: 1M executions/month (far exceeds single-user needs)

**GitHub Contents API patterns**:

- `GET /repos/{owner}/{repo}/contents/{path}` — read file (returns base64 content + sha)
- `PUT /repos/{owner}/{repo}/contents/{path}` — create/update file (requires sha for update, implements last-write-wins)
- Response includes `sha` for ETag-style caching
- Files ≤100MB supported; base64 encoding for binary (photos)

**Caching strategy**:

- Store file `sha` in Azure Function memory (warm instances)
- On read: send `If-None-Match` with stored sha → GitHub returns 304 if unchanged
- On write: fetch current sha, PUT with that sha (last-write-wins)
- Photos: cache in-memory with sha as cache key; rarely change after initial upload

**Alternatives considered**:

- Direct browser-to-GitHub API: Exposes PAT to browser, violates security requirements
- Azure Blob Storage: Adds cost; GitHub repo is free and version-controlled
- Azure Cosmos DB free tier: 1000 RU/s free but adds complexity; JSON file is simpler

## 3. Vite Build-Time Feature Flag

**Decision**: Use `VITE_MODE` env var with `.env.local` and `.env.hosted` files

**Rationale**:

- Vite natively supports `.env.[mode]` files loaded via `--mode` flag
- `import.meta.env.VITE_MODE` available at build time, tree-shaken in production
- Dead code elimination removes unused mode's imports from the bundle
- `vite build --mode hosted` produces the SWA deployment bundle
- `vite build` (default, no mode) produces the local-only bundle

**Implementation pattern**:

```typescript
// src/config/mode.ts
export const APP_MODE = import.meta.env.VITE_MODE as 'local' | 'hosted';
export const isHostedMode = APP_MODE === 'hosted';
export const isLocalMode = APP_MODE !== 'hosted'; // Default to local
```

**Build commands**:

```json
{
  "scripts": {
    "build": "vite build",
    "build:hosted": "vite build --mode hosted",
    "dev": "vite",
    "dev:hosted": "vite --mode hosted"
  }
}
```

**Alternatives considered**:

- Runtime config.json: Adds network request at startup; can't tree-shake unused code
- URL-based detection: Fragile; breaks in local dev with custom hostnames
- Feature flag service (LaunchDarkly, etc.): Overkill for binary local/hosted toggle

## 4. Storage Abstraction Layer

**Decision**: Create a `StorageProvider` interface implemented by both local and GitHub storage adapters

**Rationale**:

- Existing `storage.ts` uses File System Access API directly in component code
- Need to swap storage implementation based on feature flag without changing components
- Interface provides: `loadProject()`, `saveProject()`, `loadPhoto()`, `savePhoto()`
- Components consume storage via a React hook (`useStorage`) that resolves the correct adapter

**Interface design**:

```typescript
interface StorageProvider {
  loadProject(): Promise<ProjectData>;
  saveProject(data: ProjectData): Promise<void>;
  loadPhoto(filename: string): Promise<string | null>; // Returns data URL
  savePhoto(filename: string, blob: Blob): Promise<string>; // Returns stored filename
  isAvailable(): boolean;
}
```

**Migration approach**:

- Wrap existing `storage.ts` functions in a `LocalStorageProvider` class (thin adapter)
- Create new `GitHubStorageProvider` that calls Azure Functions API routes
- `useStorage` hook selects provider based on `VITE_MODE`
- No changes to existing component logic — only the storage call target changes

**Alternatives considered**:

- Modify `storage.ts` directly with if/else branches: Violates constitution principle VI (Progressive Enhancement), couples modes
- Context-based injection: React Context works but adds boilerplate vs. a simple hook

## 5. Azure SWA Deployment & Configuration

**Decision**: Deploy via GitHub Actions (SWA's default CI/CD) from the same or a separate repository

**Rationale**:

- Azure SWA can connect to a GitHub repository for automatic deployments
- Free tier allows 1 deployment slot + 1 staging slot
- Configuration via `staticwebapp.config.json` at repo root
- API functions deployed automatically from `api/` directory
- Custom domain support (1 free custom domain) available if needed later

**Deployment config**:

- `app_location`: `/` (Vite output)
- `api_location`: `api` (Azure Functions)
- `output_location`: `dist` (Vite build output)
- Build command: `npm run build:hosted`

**Application settings** (configured in Azure Portal, not in code):

- `GITHUB_PAT`: Fine-grained PAT with Contents read/write on the data repository
- `GITHUB_REPO_OWNER`: Owner of the private data repository
- `GITHUB_REPO_NAME`: Name of the private data repository
- `GITHUB_REPO_BRANCH`: Branch to read/write (default: `main`)

**Alternatives considered**:

- Manual deployment via Azure CLI: Works but loses automatic CI/CD
- Separate infrastructure repo: Adds complexity; single repo is simpler for personal project

## 6. Mobile Browser Compatibility

**Decision**: No additional framework changes needed; existing React + Mantine + D3 stack is mobile-compatible

**Rationale**:

- Mantine UI is responsive by default with mobile breakpoints
- D3.js SVG visualization supports touch events (pinch-zoom, tap)
- Existing network canvas already handles touch via pointer events
- No new dependencies needed for mobile support
- Main concern is viewport meta tag and touch-action CSS (likely already present)

**Verification needed during implementation**:

- Ensure `<meta name="viewport" content="width=device-width, initial-scale=1">` exists
- Test touch interactions on D3 force simulation (drag, pinch-zoom)
- Verify Mantine tab navigation is touch-friendly at small screen sizes

**Alternatives considered**:

- React Native / Capacitor wrapper: Overkill for browser access; adds build complexity
- Separate mobile UI: Violates DRY; responsive web is sufficient
