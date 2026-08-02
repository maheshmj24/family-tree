---
title: Family Tree Copilot Instructions
description: Repository-specific guidance for local and hosted family tree development
---

## Architecture

- Preserve both local and hosted builds unless a change explicitly retires one.
- Keep family-tree domain behavior independent of the selected storage provider.
- Route tree and photo persistence through `StorageProvider`.
- Require owner authorization in both Static Web Apps routes and every Function.
- Never expose the GitHub PAT or real family data to browser code or source control.

## Documentation

The historical hosted-mode design is under `specs/001-add-auth/`. The current
deployment procedure is `docs/FIRST_DEPLOYMENT.md`. Update public documentation
when behavior, configuration, or security requirements change.
