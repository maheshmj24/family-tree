---
title: Secure Hosted Family Tree V2 Specification
description: As-built requirements and acceptance criteria for owner-only Azure hosting, GitHub storage, local mode, and responsive access
ms.date: 2026-08-02
ms.topic: reference
---

## Status

Implemented and deployed. This specification describes the current V2 behavior.
The original May 2026 design artifacts remain in this directory with an
`original-` prefix for historical traceability.

## Scope

V2 adds a secure hosted operating mode while preserving the original local-only
application. Hosted mode runs on Azure Static Web Apps, uses managed GitHub
sign-in, restricts all tree data to one invited owner, and stores tree JSON and
photos in a separate private GitHub repository.

The release includes:

- Local and hosted builds selected at build time
- Owner-only authorization at the Static Web Apps and Function layers
- GitHub-backed tree and photo persistence through `StorageProvider`
- Save ordering and photo rollback that prevent UI and storage divergence
- Conditional GitHub reads using real HTTP ETags
- Responsive People, Network, and Tree views for phone and desktop use
- Automated tests, deployment workflow, and first-deployment documentation

## Goals

- Permit the owner to access and edit the tree from a phone or desktop browser
- Prevent every other anonymous or authenticated identity from reading tree data
- Keep the GitHub personal access token and family data out of browser code and
  the application source repository
- Retain the existing local filesystem workflow without an Azure dependency
- Keep single-owner hosting within the Azure Static Web Apps and GitHub free tiers
- Preserve data portability through the existing `family-tree.json` and `photos/`
  layout

## Non-goals

- Multi-user viewer or editor roles
- Public or link-based sharing
- Conflict-free collaborative editing
- Offline editing in hosted mode
- A custom OAuth implementation
- A paid database or object-storage dependency

## Operating Modes

### Local mode

`npm run build` and `npm run dev` default to local mode. The application does not
require authentication and persists tree data and photos through the browser File
System Access API. Local behavior remains independent of Azure and GitHub APIs.

### Hosted mode

`npm run build:hosted` and `npm run dev:hosted` load `.env.hosted`, where
`VITE_MODE=hosted`. The application checks the Static Web Apps principal, loads
project data automatically through `/api/tree`, and routes all tree and photo
persistence through the managed Functions API.

The mode is immutable after bundling. Changing modes requires a rebuild.

## Authorization Model

Authorization uses defense in depth.

### Static Web Apps boundary

`staticwebapp.config.json` applies these rules:

- `/.auth/login/github`, `/.auth/logout`, and `/.auth/me` permit anonymous and
  authenticated callers so sign-in and sign-out can function
- `/assets/*` permits anonymous and authenticated callers so the protected SPA can
  load its bundles after routing
- `/api/*` requires the custom `owner` role
- `/*` requires the custom `owner` role
- Unauthorized navigation redirects to GitHub sign-in
- SPA fallback excludes API and authentication endpoints

The owner role is assigned through a Static Web Apps invitation. Authentication
alone never grants application access.

### Function boundary

Every tree and photo Function calls `authorizeOwner` before parsing or accessing
family data. The helper requires all of the following:

- `OWNER_USER_ID` is configured; otherwise access fails closed with HTTP 503
- The `x-ms-client-principal` header is present and valid
- `identityProvider` equals `OWNER_IDENTITY_PROVIDER` (default `github`)
- `userId` equals `OWNER_USER_ID`
- `userRoles` contains both `authenticated` and `owner`

A missing principal returns HTTP 401. A different authenticated identity or a
principal without the owner role returns HTTP 403.

Functions use `authLevel: anonymous` because Static Web Apps supplies the client
principal header and the shared authorization helper performs the application
check. This setting does not make the data API public.

### Browser boundary

`AuthGuard` and `useAuth` provide loading, login, and logout UI. They are usability
controls, not the security boundary. Route and Function checks remain mandatory.

## Secret and Data Boundaries

The application source repository must not contain real family data, owner user
IDs, invitation links, deployment tokens, or GitHub personal access tokens.

Hosted Functions read these Azure application settings:

| Setting                   | Purpose                                      |
| ------------------------- | -------------------------------------------- |
| `GITHUB_PAT`              | Private repository Contents token            |
| `GITHUB_REPO_OWNER`       | Data repository owner                        |
| `GITHUB_REPO_NAME`        | Data repository name                         |
| `GITHUB_REPO_BRANCH`      | Data branch, default `main`                  |
| `OWNER_USER_ID`           | Opaque Static Web Apps ID for the sole owner |
| `OWNER_IDENTITY_PROVIDER` | Expected provider, default `github`          |

Only variables prefixed with `VITE_` enter browser bundles. No secret may use that
prefix. Local secrets belong in ignored `api/local.settings.json`.

The private data repository contains:

```text
family-tree.json
photos/
```

## Storage Architecture

Components depend on the `StorageProvider` contract rather than a concrete
backend. `useStorage` selects the provider from the build mode.

- `LocalStorageProvider` delegates to the existing filesystem implementation
- `GitHubStorageProvider` calls `/api/tree` and `/api/photos/{filename}`
- Functions call the GitHub Contents API with the server-side fine-grained PAT
- The tree schema and photo paths remain compatible across modes

## Data Consistency

Tree mutations use persist-before-publish ordering. The application saves the new
project through the selected provider before replacing React state. A failed save
therefore leaves the last persisted project visible instead of presenting an
unsaved state as successful.

Photo replacement follows this sequence:

1. Process and upload the new WebP photo.
2. Save the person record with the new photo path.
3. Delete the previous photo only after the person save succeeds.
4. Delete the newly uploaded photo when the person save fails.

Deleting a person persists removal of the person and relationships before
attempting best-effort cleanup of the old photo.

GitHub tree writes fetch the current blob SHA and retry one HTTP 409 conflict with
a refreshed SHA. GitHub commit history remains the recovery mechanism for the
single-owner last-write-wins model.

## Photo Requirements

- Route filenames match `[a-z0-9-]+.webp`
- Upload content type is `image/webp`
- Uploaded photos do not exceed 50 KiB
- Browser processing crops and optimizes photos before upload
- Photo responses use `Cache-Control: private, no-cache`
- Browser object URLs and photo caches are invalidated when photos change

## Caching

Function reads retain GitHub content, blob SHA, and the real HTTP `ETag` response
header in memory. Subsequent reads send `If-None-Match`; an HTTP 304 reuses the
cached content.

The binary photo cache is bounded to 100 entries and evicts the oldest entry when
that limit is exceeded. Writes update the relevant cache and deletes invalidate
both text and binary entries for the path. Cache state is an optimization and may
be lost when a Function instance is recycled.

## API Contract

The current endpoint and response details are defined in
[API Contracts](contracts/api.md). All error responses use this shape:

```typescript
type ApiError = {
  error: string;
  message: string;
  statusCode: number;
};
```

The principal authorization responses are HTTP 401, 403, and 503. Validation,
GitHub, size, missing-file, and rate-limit failures use HTTP 400, 404, 413, 429,
and 502 as applicable.

## Responsive Experience

The hosted and local interfaces share the same responsive layout.

- At phone widths, the header uses two rows with equal-width navigation tabs
- The People toolbar stacks, actions remain touch-sized, and the table retains
  checkbox, name, and actions while hiding secondary columns
- People and relationship panels stack vertically on narrow screens
- Network controls stay on one row, summary text truncates, instructions hide,
  and the legend scrolls horizontally
- Tree cards retain readable fixed sizes and the tree can scroll horizontally
- Main content uses dynamic viewport height and must not introduce body-level
  horizontal overflow
- Desktop retains the complete table and side-by-side management layout

Validation targets are 390 by 844 pixels for phone behavior and 1440 by 900 pixels
for desktop behavior.

## Reliability and Error Handling

- Hosted startup shows an explicit loading state
- Load failures show a retry action and do not silently expose stale data as saved
- API failures produce user-visible messages from structured errors
- A top-level React error boundary prevents an uncaught render failure from
  producing an unexplained blank page
- Missing authorization configuration fails closed
- Photo cleanup failures are logged without rolling back an already persisted tree
  mutation

## Deployment

The production target is Azure Static Web Apps Free with managed Node.js 22
Functions. The GitHub Actions workflow runs authorization tests, builds the hosted
frontend and API, and deploys pushes or pull requests targeting `main`.

Direct deployment uses the official Azure Static Web Apps CLI with an ephemeral
deployment token held only in the process environment. The complete bootstrap,
owner invitation, settings, verification, rotation, and recovery procedure is in
[First-Time Deployment](../../docs/FIRST_DEPLOYMENT.md).

## Functional Requirements

- FR-001: Both local and hosted builds must remain supported.
- FR-002: Hosted SPA and API routes must require the custom owner role.
- FR-003: Every Function must independently authorize the configured owner.
- FR-004: Authorization must fail closed when owner configuration is absent.
- FR-005: GitHub OAuth must be managed by Static Web Apps.
- FR-006: PATs and family data must remain server-side and outside source control.
- FR-007: Tree and photo persistence must use `StorageProvider`.
- FR-008: Hosted data must remain in a separate private GitHub repository.
- FR-009: Tree state must update only after persistence succeeds.
- FR-010: Photo replacement must clean up uncommitted uploads after failed saves.
- FR-011: GitHub reads must use HTTP ETags when available.
- FR-012: Binary caching must be bounded and mutation-aware.
- FR-013: Photo uploads must enforce filename, type, and size constraints.
- FR-014: Phone layouts must avoid body overflow and preserve core actions.
- FR-015: The desktop management layout and complete table must remain available.
- FR-016: Production deployment must test owner authorization before publishing.
- FR-017: Public documentation must not contain secrets or real family records.

## Acceptance Criteria

1. An anonymous request to `/` or `/api/tree` is redirected to GitHub sign-in.
2. An authenticated account without the owner role cannot access the SPA or API.
3. A principal with the owner role but a different user ID receives HTTP 403 from
   every Function.
4. The configured owner can load, add, edit, and delete people, relationships, and
   photos.
5. A failed project save does not update visible project state.
6. A failed person save removes any newly uploaded, uncommitted photo.
7. Local mode performs the same family-tree workflows without Azure services.
8. Phone and desktop layouts meet the responsive requirements above.
9. Both frontend modes compile, the API compiles, and authorization tests pass.
10. The private data repository can restore the tree without a proprietary export.

## Verified State

As of 2026-08-02:

- Local and hosted production builds pass
- API compilation passes
- Five owner-authorization tests pass
- Workspace diagnostics and local Sonar findings are clear
- Production route, authentication metadata, JavaScript, CSS, and API boundary
  checks pass
- Phone and desktop responsive checks pass
