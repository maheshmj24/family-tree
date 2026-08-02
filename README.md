---
title: Family Tree
description: Private family tree application for local use or authenticated Azure Static Web Apps hosting
---

## Current Version

Family Tree is an interactive React, TypeScript, and D3.js application for managing
people, photos, relationships, network visualizations, and hierarchical trees.

The current version supports two storage modes from the same source:

- Hosted mode uses GitHub authentication, Azure Static Web Apps managed Functions,
  and a separate private GitHub repository for family data
- Local mode uses the browser File System Access API and keeps all family data on
  your computer

The hosted architecture is the current release direction. The original local-only
MVP and its architecture are preserved in [README.v0.md](README.v0.md).

![React 18.2.0](https://img.shields.io/badge/React-18.2.0-blue)
![TypeScript 5.0.4](https://img.shields.io/badge/TypeScript-5.0.4-blue)
![D3.js 7.9.0](https://img.shields.io/badge/D3.js-7.9.0-orange)
![Mantine 8.2.8](https://img.shields.io/badge/Mantine-8.2.8-cyan)

## Features

- Create and edit people with cropped, optimized WebP photos
- Define parent, child, spouse, partner, sibling, step, and extended relationships
- Explore an interactive D3.js network with pan, zoom, drag, and selection
- Display hierarchical trees focused on a selected person
- Store data locally or in a private GitHub data repository
- Restrict hosted access to an invited Azure Static Web Apps `owner` role
- Enforce owner identity again inside every managed API Function

## Screenshots

### People Management

![People management](screenshots/people.png)

### Interactive Network

![Interactive network](screenshots/network.png)

### Hierarchical Tree

![Hierarchical tree](screenshots/tree.png)

## Run Locally

### Prerequisites

- Node.js 22
- npm
- Chrome or Edge for local folder access

Install dependencies and start the local development server:

```powershell
npm install
npm run dev
```

Open `http://localhost:5173`. Select a folder containing this structure:

```text
family-data/
|-- family-tree.json
`-- photos/
```

Build the local edition with:

```powershell
npm run build
```

## Deploy the Hosted Edition

Start with [First-Time Deployment](docs/FIRST_DEPLOYMENT.md). It covers the private
data repository, least-privilege token, Azure resource, first deployment, owner
invitation, application settings, and production checks.

Build the hosted frontend and API locally with:

```powershell
npm run build:hosted
npm install --prefix api
npm run build --prefix api
npm test --prefix api
```

> [!IMPORTANT]
> Never put real family data, a GitHub personal access token, an Azure deployment
> token, an owner invitation link, or an owner user ID in this repository.

## Architecture

```mermaid
flowchart LR
    Owner[Owner browser] -->|GitHub sign-in| SWA[Azure Static Web Apps]
    SWA -->|owner role| API[Managed Functions API]
    API -->|fine-grained PAT| Data[(Private GitHub data repository)]
    Local[Local browser] -->|File System Access API| Folder[(Local family folder)]
```

The storage provider boundary keeps family-tree behavior independent from the
selected persistence mode. Hosted credentials remain server-side in Static Web
Apps application settings.

## Project Structure

```text
api/                    Azure Functions and GitHub storage client
docs/                   Deployment documentation
example-data/           Non-sensitive example family data
public/                 Local-edition launcher
specs/                  Curated architecture and feature specifications
src/components/         React views and forms
src/db/                 Local and hosted storage providers
src/hooks/              Authentication, storage, and photo hooks
src/types/              Shared TypeScript models
src/utils/              Relationship and photo utilities
staticwebapp.config.json Hosted authorization and routing policy
```

## Security Model

Azure Static Web Apps routes require the custom `owner` role for the application
and `/api/*`. Each Function independently verifies the authenticated GitHub
provider, `owner` role, and configured user ID before accessing family data. The
generic `authenticated` role does not grant access.

The hosted data repository must remain private. Its fine-grained token should have
`Contents: Read and write` permission only for that repository and should use a
finite expiration date.

## Contributing

Issues and pull requests are welcome. Use example data for development and testing,
and keep personal family information out of commits and logs.

## Version History

- `v0.0.1`: Original local-only MVP, documented in
  [README.v0.md](README.v0.md)
- Current: Dual local and authenticated hosted architecture
