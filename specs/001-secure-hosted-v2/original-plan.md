---
title: Original Hosted Access Implementation Plan
description: Historical May 2026 implementation plan retained for traceability
ms.date: 2026-05-27
ms.topic: reference
---

<!-- markdownlint-disable-file MD013 -->

## Historical Status

This plan predates the final owner authorization, caching, deployment, and
responsive implementation. See [Secure Hosted Family Tree V2](spec.md) for the
as-built contract.

**Original branch**: `001-add-auth` | **Date**: 2026-05-27 | **Original spec**: [original-spec.md](original-spec.md)
**Input**: Original feature specification

## Summary

Add a build-time feature flag (`VITE_MODE=local|hosted`) to the existing family tree app that enables a second operating mode: hosted on Azure Static Web Apps with GitHub OAuth for authentication and a private GitHub repository for data storage (via Azure Functions API routes). The local mode remains unchanged. This enables mobile phone access to the family tree without a laptop.

## Technical Context

**Language/Version**: TypeScript 5.x (strict mode)
**Primary Dependencies**: React 18, Mantine UI 8, D3.js 7, Vite 5, Azure Functions (Node.js runtime)
**Storage**: Local mode: File System Access API + localStorage fallback. Hosted mode: GitHub Contents API via Azure Functions with fine-grained PAT
**Testing**: Integration tests for auth flows and API endpoints (Vitest + MSW for mocking)
**Target Platform**: Web (Chrome 86+, Edge 86+, Safari iOS, Chrome Android). Hosted on Azure Static Web Apps (free tier)
**Project Type**: Web application (SPA + serverless API)
**Performance Goals**: Full tree load ≤5 seconds on mobile (post-login); ≥30fps network visualization
**Constraints**: $0/month hosting; GitHub API 5000 req/hour; no tokens in browser; single-user
**Scale/Scope**: 1 user, ≤1000 people, ~50MB photos, 2 deployment modes

## Constitution Check

_GATE: Must pass before Phase 0 research. Re-check after Phase 1 design._

| Principle                         | Status  | Evidence                                                                                                 |
| --------------------------------- | ------- | -------------------------------------------------------------------------------------------------------- |
| I. Privacy-First                  | ✅ PASS | Private GitHub repo; TLS in transit; no analytics; PAT never exposed to browser                          |
| II. Dual Access Model             | ✅ PASS | Build-time flag produces two separate builds; local mode unchanged; hosted mode adds auth+remote storage |
| III. Data Ownership & Portability | ✅ PASS | Same JSON format in GitHub repo; can `git clone` to recover; full export always available                |
| IV. Secure by Default             | ✅ PASS | Azure SWA handles OAuth; httpOnly cookies; API validates auth; PAT server-side only                      |
| V. Performance at Scale           | ✅ PASS | Server-side caching; ETag conditional requests; lazy photo loading; ≤101 API calls per full load         |
| VI. Progressive Enhancement       | ✅ PASS | Local build has zero server dependency; hosted layers on top; no cross-mode coupling                     |

**Gate result: PASS** — No violations. Proceeding to Phase 0.

## Project Structure

### Documentation (this feature)

```text
specs/001-secure-hosted-v2/
├── original-plan.md     # This historical file
├── original-research.md # Phase 0 historical output
├── data-model.md        # Phase 1 output
├── original-quickstart.md # Phase 1 historical output
├── contracts/           # Phase 1 output (API contracts)
└── original-tasks.md    # Phase 2 historical output
```

### Source Code (repository root)

```text
src/
├── components/          # Existing UI components (unchanged for local mode)
│   ├── auth/            # NEW: Login page, AuthGuard, LogoutButton
│   ├── common/          # Existing shared components
│   ├── focus/           # Existing focus view
│   ├── network/         # Existing network visualization
│   ├── people/          # Existing people management
│   └── tree/            # Existing tree view
├── db/
│   ├── storage.ts       # Existing local storage (unchanged)
│   └── github-storage.ts  # NEW: GitHub storage adapter (same interface)
├── hooks/
│   ├── useAuth.ts       # NEW: Authentication hook (Azure SWA /.auth/me)
│   └── useStorage.ts    # NEW: Storage abstraction (switches on VITE_MODE)
├── types/
│   └── auth.ts          # NEW: Auth-related types
├── config/
│   └── mode.ts          # NEW: Feature flag configuration
├── App.tsx              # Modified: wrap with AuthGuard in hosted mode
└── main.tsx             # Existing entry point

api/                     # NEW: Azure Functions (Node.js)
├── host.json            # Azure Functions config
├── package.json         # API dependencies
├── src/
│   ├── functions/
│   │   ├── get-tree.ts      # GET /api/tree → fetch family-tree.json from GitHub
│   │   ├── save-tree.ts     # PUT /api/tree → commit family-tree.json to GitHub
│   │   ├── get-photo.ts     # GET /api/photos/:name → fetch photo from GitHub
│   │   └── upload-photo.ts  # PUT /api/photos/:name → commit photo to GitHub
│   └── lib/
│       └── github-client.ts # GitHub Contents API wrapper with ETag caching
└── tsconfig.json

staticwebapp.config.json     # NEW: Azure SWA routing, auth config
.env.local                   # VITE_MODE=local (default)
.env.hosted                  # VITE_MODE=hosted
```

**Structure Decision**: Hybrid SPA + serverless API. The `src/` directory retains the existing single-project structure. A new `api/` directory at the repo root contains Azure Functions that serve as the GitHub API proxy. This follows Azure Static Web Apps conventions where `api/` is automatically deployed as the managed Functions app.

## Complexity Tracking

No constitution violations — section not applicable.
