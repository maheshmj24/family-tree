---
title: Original Hosted Access Quickstart
description: Historical May 2026 deployment draft superseded by the current secure hosted quickstart and deployment guide
ms.date: 2026-05-27
ms.topic: reference
---

## Historical Status

This draft is retained for traceability and must not be used for production
deployment. Use [Secure Hosted V2 Quickstart](quickstart.md) and
[First-Time Deployment](../../docs/FIRST_DEPLOYMENT.md) instead.

**Feature**: 001-add-auth
**Date**: 2026-05-27

## Prerequisites

- Node.js 18+
- npm
- Azure account (free tier sufficient)
- GitHub account with a private repository for family data
- Azure CLI (`az`) installed (for SWA deployment)
- SWA CLI (`npm install -g @azure/static-web-apps-cli`) for local testing

## Local Development (local mode — existing behavior)

```bash
# Install dependencies
npm install

# Run in local mode (default)
npm run dev
# → Opens http://localhost:5173, uses File System Access API
```

## Local Development (hosted mode — with auth simulation)

```bash
# Install API dependencies
cd api && npm install && cd ..

# Run with SWA CLI (simulates Azure SWA auth locally)
npx swa start http://localhost:5173 --api-location api --run "npm run dev:hosted"
# → Opens http://localhost:4280 with simulated auth
```

## Build

```bash
# Build for local mode (default)
npm run build

# Build for hosted mode (includes auth guards)
npm run build:hosted
```

## Deploy to Azure Static Web Apps

### 1. Create Azure SWA resource

```bash
az staticwebapp create \
  --name family-tree-app \
  --resource-group family-tree-rg \
  --source https://github.com/{your-user}/{your-app-repo} \
  --branch main \
  --app-location "/" \
  --api-location "api" \
  --output-location "dist" \
  --login-with-github
```

### 2. Configure application settings

```bash
az staticwebapp appsettings set \
  --name family-tree-app \
  --setting-names \
    GITHUB_PAT=ghp_xxxxxxxxxxxxxxxxxxxx \
    GITHUB_REPO_OWNER=your-username \
    GITHUB_REPO_NAME=family-tree-data \
    GITHUB_REPO_BRANCH=main
```

### 3. Configure authentication

The `staticwebapp.config.json` in the repo root handles route-level auth:

- All routes require authentication
- Unauthenticated users are redirected to GitHub login
- Only the GitHub provider is enabled

### 4. Set up the data repository

Create a private GitHub repository with:

```text
family-tree-data/
├── family-tree.json    # Your existing data (or empty: {"people":[],"relationships":[]})
└── photos/             # Your existing photos (or empty directory)
```

### 5. Generate a fine-grained GitHub PAT

1. Go to GitHub → Settings → Developer settings → Fine-grained tokens
2. Create token with:
   - Repository access: Only select the data repository
   - Permissions: Contents (Read and write)
   - Expiration: Set a reminder to rotate

## Environment Files

### `.env.local` (default — local mode)

```env
VITE_MODE=local
```

### `.env.hosted` (hosted mode build)

```env
VITE_MODE=hosted
```

## Verification

After deployment:

1. Navigate to your SWA URL → should redirect to GitHub login
2. Log in → should see your family tree
3. Add a person → verify commit appears in the data repository
4. Open on mobile phone → same data visible
5. Log out → confirm no data accessible without re-login
