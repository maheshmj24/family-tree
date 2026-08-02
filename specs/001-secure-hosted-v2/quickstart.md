---
title: Secure Hosted V2 Quickstart
description: Short path for validating local and hosted builds and locating the production deployment procedure
ms.date: 2026-08-02
ms.topic: quickstart
---

## Build Locally

Install frontend and API dependencies:

```powershell
npm install
npm install --prefix api
```

Validate both application modes and the managed Functions API:

```powershell
npm run build
npm run build:hosted
npm test --prefix api
npm run build --prefix api
```

Use `npm run dev` for the local filesystem mode. Use `npm run dev:hosted`
behind the Static Web Apps CLI when testing managed authentication and Functions
locally.

## Configure Hosted Mode

Hosted mode requires two repositories:

- This application repository, which may be public
- A separate private data repository containing `family-tree.json` and `photos/`

Configure these values only as Azure Static Web Apps application settings or in
ignored `api/local.settings.json`:

- `GITHUB_PAT`
- `GITHUB_REPO_OWNER`
- `GITHUB_REPO_NAME`
- `GITHUB_REPO_BRANCH`
- `OWNER_USER_ID`
- `OWNER_IDENTITY_PROVIDER`

Never place a token, owner user ID, invitation link, or real family record in this
repository or in a `VITE_` environment variable.

## Deploy and Bootstrap the Owner

Follow [First-Time Deployment](../../docs/FIRST_DEPLOYMENT.md) for the complete
procedure. It covers:

1. Creating the private data repository and least-privilege PAT.
2. Creating or selecting the Static Web Apps resource.
3. Deploying the frontend and managed Functions.
4. Identifying the Static Web Apps user ID.
5. Inviting that identity with the custom `owner` role.
6. Configuring owner and GitHub application settings.
7. Verifying anonymous denial, owner access, persistence, mobile behavior, token
   rotation, and recovery.

## Verify the Security Boundary

After deployment, confirm all of these outcomes:

- Anonymous `/` and `/api/tree` requests redirect to GitHub sign-in
- `/.auth/me` remains available for authentication bootstrap
- An authenticated account without the owner role cannot open the application
- A principal with a different user ID receives HTTP 403 from every Function
- The configured owner can create, edit, and delete tree data and photos
- Static JavaScript and CSS assets load successfully after authorization

The authoritative behavior and acceptance criteria are in
[Secure Hosted Family Tree V2 Specification](spec.md).
