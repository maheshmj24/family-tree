---
title: Original Hosted Access Task List
description: Historical Spec Kit task snapshot retained without treating it as current completion status
ms.date: 2026-05-27
ms.topic: reference
---

<!-- markdownlint-disable-file MD013 -->

## Historical Status

This task list is a planning snapshot. Its paths, test expectations, and checked
states do not define the current implementation. See [Secure Hosted Family Tree
V2](spec.md) and the repository tests for current requirements and validation.

**Input**: Original design documents now retained with `original-` prefixes
**Prerequisites**: original-plan.md, original-spec.md, original-research.md, data-model.md, contracts/

**Tests**: Integration tests included for auth flows and API endpoints per constitution requirement.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization — environment files, build configuration, new directories, dependencies

- [x] T001 Create `.env.local` file at repo root with `VITE_MODE=local`
- [x] T002 [P] Create `.env.hosted` file at repo root with `VITE_MODE=hosted`
- [x] T003 [P] Add Vite env type declaration in `src/types/env.d.ts` for `VITE_MODE`
- [x] T004 Update `package.json` to add `build:hosted` and `dev:hosted` scripts
- [x] T005 [P] Create `src/config/` directory and `src/config/mode.ts` with `APP_MODE`, `isHostedMode`, `isLocalMode` exports
- [x] T006 Create `api/` directory structure: `api/package.json`, `api/tsconfig.json`, `api/host.json`, `api/src/functions/`, `api/src/lib/`
- [x] T007 [P] Install API dependencies: `cd api && npm init -y && npm install @azure/functions` and add TypeScript config
- [x] T008 Create `staticwebapp.config.json` at repo root with auth routes, role requirements, and response overrides per research.md
- [x] T009 [P] Create `src/types/auth.ts` with `AuthUser`, `AppMode`, and `ApiError` type definitions from data-model.md
- [x] T010 [P] Create `src/types/storage.ts` with `StorageProvider` interface and `GitHubFileMetadata` type from data-model.md

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Storage abstraction layer that enables both modes to coexist — MUST complete before user story phases

- [x] T011 Create `src/db/storage-provider.ts` defining the `StorageProvider` interface
- [x] T012 Create `src/db/local-storage-provider.ts` wrapping existing `storage.ts` functions (`initializeProject`, `saveProject`, photo operations) in a class implementing `StorageProvider`
- [x] T013 Create `src/hooks/useStorage.ts` hook that selects `LocalStorageProvider` or `GitHubStorageProvider` based on `isHostedMode` from `src/config/mode.ts`
- [x] T014 Create `api/src/lib/github-client.ts` implementing GitHub Contents API wrapper with ETag caching, read/write file, and base64 encoding per research.md section 2

---

## Phase 3: User Story 2 — Feature Flag Toggle (P2)

**Story goal**: Build-time feature flag controls local vs. hosted mode; local mode unchanged; hosted mode requires auth before showing data.

**Independent test criteria**: Toggle `VITE_MODE` between builds and verify local mode works unchanged while hosted mode shows login redirect.

- [x] T015 [US2] Modify `src/App.tsx` to conditionally wrap content with `AuthGuard` component when `isHostedMode` is true
- [x] T016 [P] [US2] Create `src/components/auth/AuthGuard.tsx` that checks auth state and renders children or login redirect
- [x] T017 [P] [US2] Update `vite.config.ts` to support `--mode hosted` flag (ensure env files are loaded correctly)
- [x] T018 [US2] Refactor `src/App.tsx` to use `useStorage()` hook instead of directly importing from `src/db/storage.ts` — local mode must work identically via `LocalStorageProvider`
- [x] T019 [US2] Verify local mode build (`npm run build`) produces bundle with no auth/API code references (manual tree-shaking check)

---

## Phase 4: User Story 3 — Authentication (P3)

**Story goal**: In hosted mode, user must log in via GitHub OAuth before seeing any family data; logout clears session.

**Independent test criteria**: Unauthenticated access is denied; login succeeds via GitHub OAuth; session persists across page reloads; logout invalidates session.

- [x] T020 [US3] Create `src/hooks/useAuth.ts` hook that fetches `/.auth/me`, parses `clientPrincipal`, and exposes `user`, `isAuthenticated`, `isLoading`, `login()`, `logout()` methods
- [x] T021 [P] [US3] Create `src/components/auth/LoginPage.tsx` with GitHub login button that redirects to `/.auth/login/github?post_login_redirect_uri=/`
- [x] T022 [P] [US3] Create `src/components/auth/LogoutButton.tsx` that navigates to `/.auth/logout?post_logout_redirect_uri=/`
- [x] T023 [US3] Integrate `LogoutButton` into `App.tsx` header/navbar (visible only in hosted mode when authenticated)
- [x] T024 [US3] Update `AuthGuard.tsx` to use `useAuth()` hook: show `LoginPage` when unauthenticated, loading spinner when checking, children when authenticated
- [ ] T025 [US3] Add integration test for auth flow in `tests/integration/auth.test.ts` — mock `/.auth/me` responses and verify guard behavior

---

## Phase 5: User Story 4 — GitHub Storage (P4)

**Story goal**: Family tree JSON and photos stored in a GitHub private repo via Azure Functions; data loads on app start and saves on edit.

**Independent test criteria**: Add/edit person → commit appears in GitHub repo; load app → latest data from repo displayed; browse GitHub repo → see `family-tree.json` and `photos/`.

- [x] T026 [US4] Implement `api/src/functions/get-tree.ts` — Azure Function that fetches `family-tree.json` from GitHub using `github-client.ts`, returns JSON response per contracts/api.md
- [x] T027 [P] [US4] Implement `api/src/functions/save-tree.ts` — Azure Function that commits `family-tree.json` to GitHub with last-write-wins conflict resolution per contracts/api.md
- [x] T028 [P] [US4] Implement `api/src/functions/get-photo.ts` — Azure Function that fetches a photo by filename from GitHub `photos/` directory, returns binary with cache headers per contracts/api.md
- [x] T029 [P] [US4] Implement `api/src/functions/upload-photo.ts` — Azure Function that commits a photo to GitHub `photos/` directory with size/type validation per contracts/api.md
- [x] T030 [P] [US4] Implement `api/src/functions/delete-photo.ts` — Azure Function that deletes a photo from GitHub repository per contracts/api.md
- [x] T031 [US4] Create `src/db/github-storage-provider.ts` implementing `StorageProvider` — calls `/api/tree` and `/api/photos/:name` endpoints, caches responses in memory
- [x] T032 [US4] Wire `GitHubStorageProvider` into `useStorage.ts` hook for hosted mode — verify that `App.tsx` loads/saves data through the provider seamlessly
- [x] T033 [US4] Add loading and error states to `App.tsx` for hosted mode — show spinner during API fetch, error banner with retry on failure, "read-only" indicator when API unavailable
- [ ] T034 [US4] Add integration tests for Azure Functions in `api/tests/functions.test.ts` — mock GitHub API responses and verify correct request formation, caching, and error handling

---

## Phase 6: User Story 1 — Mobile Access (P1)

**Story goal**: Owner accesses full family tree from phone browser — login, view network, browse tree, view people.

**Independent test criteria**: Deploy hosted build, open on phone, log in, navigate all tabs, verify touch interactions work.

- [x] T035 [US1] Verify `index.html` has correct viewport meta tag: `<meta name="viewport" content="width=device-width, initial-scale=1">`
- [x] T035 [US1] Verify `index.html` has correct viewport meta tag: `<meta name="viewport" content="width=device-width, initial-scale=1">`
- [x] T036 [P] [US1] Audit and fix Mantine responsive breakpoints in `src/components/people/PeopleManager.tsx` and `src/components/people/PeopleTab.tsx` for small screens
- [x] T037 [P] [US1] Verify D3 network visualization touch events (pinch-zoom, tap-to-select, drag) work correctly in `src/components/network/NetworkCanvas.tsx` — add `touch-action: none` CSS if missing
- [ ] T038 [US1] Test full end-to-end flow: deploy to Azure SWA, open on mobile browser, login, view tree, add person, verify data persists
- [x] T039 [US1] Add `.github/workflows/azure-static-web-apps.yml` GitHub Actions workflow for automated deployment to Azure SWA on push to `main`

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Final integration, documentation, and deployment readiness

- [x] T040 Update `README.md` to document hosted mode setup, deployment instructions, and environment configuration
- [x] T041 [P] Add `.gitignore` entries for `api/node_modules/`, `api/dist/`, `.env.hosted` (if it contains secrets — it shouldn't, but defense in depth)
- [x] T042 [P] Ensure `staticwebapp.config.json` disables all auth providers except GitHub (block Twitter, AAD, etc.)
- [x] T043 Perform final local-mode regression: run `npm run dev` (local mode), verify all existing functionality works unchanged with no auth prompts
- [x] T044 [P] Add `api/local.settings.json.example` with placeholder values for local Azure Functions development

---

## Dependencies

```text
Phase 1 (Setup)
  └── Phase 2 (Foundational: StorageProvider interface + adapters)
        ├── Phase 3 (US2: Feature Flag) ← depends on StorageProvider
        │     └── Phase 4 (US3: Auth) ← depends on AuthGuard from US2
        │           └── Phase 6 (US1: Mobile) ← depends on auth + storage
        └── Phase 5 (US4: GitHub Storage) ← depends on StorageProvider interface
              └── Phase 6 (US1: Mobile) ← depends on working hosted mode
```

**Critical path**: T001→T006→T011→T012→T013→T014→T015→T018→T020→T024→T026→T031→T032→T038

## Parallel Execution Opportunities

| Group            | Parallelizable Tasks         | Reason                             |
| ---------------- | ---------------------------- | ---------------------------------- |
| Setup env files  | T001, T002, T003, T005       | Independent files, no dependencies |
| Type definitions | T009, T010                   | Separate type files                |
| Auth components  | T021, T022                   | Independent UI components          |
| API functions    | T026, T027, T028, T029, T030 | Independent Azure Function files   |
| Mobile fixes     | T035, T036, T037             | Independent UI audits              |
| Polish           | T040, T041, T042, T044       | Independent docs/config            |

## Implementation Strategy

**MVP (Minimum Viable)**: Complete Phases 1–5 (T001–T034). This delivers a working hosted app with auth and GitHub storage. Mobile access (Phase 6) works automatically since the existing UI is already responsive — Phase 6 is verification and polish.

**Incremental delivery**:

1. After Phase 2: Local mode still works identically (regression confidence)
2. After Phase 3: Feature flag switching verified locally
3. After Phase 4: Auth guard functional (test with SWA CLI emulator)
4. After Phase 5: Full hosted mode works end-to-end
5. After Phase 6: Mobile verified, deployment automated
