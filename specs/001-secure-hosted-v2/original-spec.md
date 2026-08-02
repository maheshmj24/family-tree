---
title: Original Hosted Access Feature Specification
description: Historical May 2026 draft retained for traceability and superseded by the secure hosted V2 as-built specification
ms.date: 2026-05-27
ms.topic: reference
---

<!-- markdownlint-disable-file MD013 -->

## Historical Status

This original draft records the initial `001-add-auth` scope. It is not the
current security contract. See [Secure Hosted Family Tree V2](spec.md) for the
implemented owner-only design and verified behavior.

**Feature Branch**: `001-add-auth`
**Created**: 2026-05-27
**Status**: Superseded historical draft
**Input**: User description: "Feature flag driven approach to add authentication and authorisation so the app can be hosted and accessed from phone when away from laptop. Budget-conscious, considering GitHub-hosted storage approach."

## User Scenarios & Testing _(mandatory)_

### User Story 1 - Access Family Tree from Phone (Priority: P1)

As the tree owner, I want to access my family tree from my phone's browser when I'm away from my laptop, so that I can view and show family connections on the go without needing my local files.

**Why this priority**: This is the core motivation for the entire feature — remote access from mobile devices. Without this, there is no reason to add hosting or auth.

**Independent Test**: Can be fully tested by deploying the app with hosted storage, logging in on a mobile browser, and verifying that the same family tree data is visible and navigable as on desktop.

**Acceptance Scenarios**:

1. **Given** the app is deployed and I have an account, **When** I open the app URL on my phone and log in, **Then** I see my family tree with all people and relationships intact.
2. **Given** I am viewing the network visualization on my phone, **When** I pinch-to-zoom and tap nodes, **Then** the interaction is responsive and I can view person details.
3. **Given** I am logged in on my phone, **When** I navigate to the tree view, **Then** I can browse the hierarchical family tree centered on any person.

---

### User Story 2 - Feature Flag Toggle Between Local and Hosted Mode (Priority: P2)

As the developer/owner, I want a feature flag system that controls whether the app runs in local-only mode (current behavior) or hosted mode (with auth and remote storage), so that I can incrementally roll out hosting without breaking the existing local workflow.

**Why this priority**: The feature flag is the architectural enabler — it ensures the existing local-file approach continues to work unchanged while hosted mode is developed and tested alongside it.

**Independent Test**: Can be tested by toggling the feature flag and verifying that in local mode, the app behaves exactly as it does today (no login required, File System Access API), and in hosted mode, it requires authentication before showing data.

**Acceptance Scenarios**:

1. **Given** the feature flag is set to "local", **When** I open the app, **Then** no login screen appears and the app works with File System Access API as before.
2. **Given** the feature flag is set to "hosted", **When** I open the app, **Then** I am redirected to a login page before seeing any family data.
3. **Given** the feature flag is set to "hosted", **When** I am not authenticated and try to access any data endpoint, **Then** I am denied access.

---

### User Story 3 - Authenticate to Protect Family Data (Priority: P3)

As the tree owner, I want to log in with a secure authentication method so that only I (and people I explicitly authorize) can view or edit my family tree when it's hosted online.

**Why this priority**: Authentication is the security gate. Once the app is hosted publicly, unauthorized access must be impossible.

**Independent Test**: Can be tested by attempting to access the hosted app without credentials (denied), then logging in with valid credentials (granted), and verifying session persistence across page reloads.

**Acceptance Scenarios**:

1. **Given** I am an unauthenticated user, **When** I navigate to the hosted app URL, **Then** I see only the login page with no family data visible.
2. **Given** I have valid credentials, **When** I submit them on the login page, **Then** I am authenticated and redirected to my family tree.
3. **Given** I am authenticated, **When** I close and reopen the browser within the session duration, **Then** I remain logged in without re-entering credentials.
4. **Given** I am authenticated, **When** I click "Log out", **Then** my session is invalidated and I am returned to the login page.

---

### User Story 4 - Store Family Data in GitHub Repository (Priority: P4)

As the tree owner, I want my family tree JSON and photos stored in a GitHub repository so that I get free, reliable, version-controlled storage without paying for a database — and I can still access the raw data directly on GitHub if needed.

**Why this priority**: This solves the storage/cost problem. GitHub provides free private repositories with version history, eliminating the need for a paid database while maintaining data portability and backup.

**Independent Test**: Can be tested by creating/editing a person in the hosted app and verifying that the changes appear as a commit in the configured GitHub repository, and that loading the app retrieves the latest data from GitHub.

**Acceptance Scenarios**:

1. **Given** I am authenticated in hosted mode, **When** I add a new person, **Then** the updated `family-tree.json` is committed to my configured GitHub repository.
2. **Given** data exists in the GitHub repository, **When** I load the app in hosted mode, **Then** the latest `family-tree.json` is fetched and displayed.
3. **Given** I make an edit that conflicts with a concurrent change (e.g., edited on two devices), **When** I save, **Then** the system uses last-write-wins — the most recent save overwrites the previous version, with GitHub commit history as the recovery mechanism.
4. **Given** I want to verify my data, **When** I browse the GitHub repository directly, **Then** I can see `family-tree.json` and the `photos/` folder with my data.

---

### Edge Cases

- What happens when the GitHub API is temporarily unavailable? The app should show cached data with a "read-only / offline" indicator.
- What happens when the user's auth token expires mid-session? The app should prompt re-authentication without losing unsaved work.
- What happens when the family tree JSON exceeds GitHub's file size limit (100MB)? For typical usage (≤1000 people), this is not expected to occur; the app should warn if approaching limits.
- What happens when photos exceed GitHub's repository size recommendations? Photos should be stored as optimized WebP (≤50KB each); 1000 photos = ~50MB which is well within GitHub limits.
- What happens when the feature flag is changed while the user is mid-session? The app should require a page reload to switch modes.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: System MUST support a build-time feature flag (`VITE_MODE=local|hosted`) that switches between "local" mode (File System Access API, no auth) and "hosted" mode (remote storage with auth). Each mode produces a separate build via Vite `.env` files.
- **FR-002**: In hosted mode, system MUST require authentication before displaying any family data.
- **FR-003**: System MUST authenticate via Azure Static Web Apps built-in GitHub authentication provider (`/.auth/login/github`). Session management is handled by the platform via secure httpOnly cookies — no custom auth proxy required.
- **FR-004**: In hosted mode, system MUST read and write `family-tree.json` to a configurable GitHub repository via an Azure Functions API route. The GitHub PAT is stored as a server-side app setting — never exposed to the browser.
- **FR-005**: In hosted mode, system MUST store and retrieve photos from the same GitHub repository in the `photos/` directory, via the same Azure Functions API route with server-side caching to minimize GitHub API calls.
- **FR-006**: System MUST preserve the existing local-mode behavior unchanged when the feature flag is set to "local".
- **FR-007**: System MUST support single-user owner access (full CRUD). Multi-user roles (viewer, editor) are deferred to a future iteration.
- **FR-008**: System MUST work on mobile browsers (Chrome and Safari on iOS/Android) with touch-friendly interactions.
- **FR-009**: System MUST cache fetched data locally (in-memory or localStorage) to minimize repeated API calls and support offline viewing of previously loaded data.
- **FR-010**: System MUST handle GitHub API rate limits gracefully by caching responses server-side (Azure Function), using conditional requests (ETags), and showing appropriate user feedback if limits are approached. A full load of 100 people + photos uses ~101 requests against a 5,000/hour limit.

### Key Entities

- **User**: A person who accesses the hosted app. Has an identity (via OAuth), a role (owner/viewer), and is associated with one or more family tree projects.
- **Feature Flag**: A build-time environment variable (`VITE_MODE`) that determines the app's operating mode (local vs. hosted). Set via Vite `.env` files (`.env.local`, `.env.hosted`) producing separate builds per mode.
- **Session**: An authenticated user's active connection. Has an expiry time, associated tokens, and refresh capability.
- **GitHub Storage Binding**: Configuration linking a family tree project to a specific GitHub repository and branch. Stored as Azure SWA app settings (repo owner, name, branch). Accessed via Azure Functions API route with a fine-grained PAT scoped to that single repository.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: Owner can view and navigate the complete family tree on a mobile phone within 5 seconds of login.
- **SC-002**: Total monthly hosting cost is $0 for a single-user scenario (using free-tier services only).
- **SC-003**: Switching between local and hosted mode requires only a configuration change — no code modifications or data migration steps.
- **SC-004**: An unauthenticated user cannot access any family data in hosted mode — 100% of unauthorized requests are rejected.
- **SC-005**: Data saved in hosted mode is recoverable by directly cloning the GitHub repository — no vendor lock-in.
- **SC-006**: The app remains fully functional in local mode with zero network dependency when the feature flag is set to "local".

## Clarifications

### Session 2026-05-27

- Q: Which conflict resolution strategy should hosted mode use for concurrent edits? → A: Last-write-wins; GitHub commit history serves as recovery. Single-user, so concurrent conflicts are rare.
- Q: How should the app store and manage the GitHub OAuth token? → A: Managed by Azure Static Web Apps platform. Secure httpOnly cookies for session; tokens never exposed to client-side JavaScript. No custom auth proxy needed.
- Q: How should the feature flag be configured? → A: Build-time env var (`VITE_MODE=local|hosted`) via Vite `.env` files. Two separate builds — local build (default, no auth) and hosted build (with auth).
- Q: Which hosting platform should the deployed hosted build use? → A: Azure Static Web Apps (free tier). Built-in GitHub OAuth eliminates custom auth proxy. Platform manages login flow, secure httpOnly cookies, and session lifecycle.
- Q: How should the app access the GitHub repository for data storage? → A: Azure Functions API route (included with SWA free tier) holds a fine-grained GitHub PAT as a server-side app setting. Client calls the API, API calls GitHub. Token never in browser. Rate limits (5000 req/hour) are well within single-user needs (~101 requests per full load of 100 people).

## Assumptions

- This is a single-user application. The tree owner is the sole user of hosted mode. Multi-user sharing (viewer roles, family member access) is explicitly deferred — not in scope for this feature.
- A GitHub account is available and the user is willing to store family data in a private GitHub repository.
- GitHub's free tier (unlimited private repos, GitHub API rate limits of 5000 req/hour for authenticated users) is sufficient for personal use.
- The deployment target for hosted mode is Azure Static Web Apps (free tier) which provides built-in GitHub OAuth authentication, secure session cookies, and integrated Azure Functions if needed. No custom auth proxy is required — the platform handles the OAuth flow.
- GitHub OAuth (or a GitHub Personal Access Token stored securely) will serve as both the authentication mechanism and the storage access credential. Azure Static Web Apps manages the OAuth flow and session; the app receives the authenticated user identity via `/.auth/me`.
- The existing `family-tree.json` format and `photos/` folder structure will be used as-is in the GitHub repository — no schema changes needed.
- Mobile browser support focuses on modern Chrome (Android) and Safari (iOS) — no legacy browser support required.
