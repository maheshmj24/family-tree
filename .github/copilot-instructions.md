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

The authoritative hosted-mode specification is under
`specs/001-secure-hosted-v2/`. Files prefixed with `original-` are historical and
must not override the current spec, tests, or deployment guide. The current
deployment procedure is `docs/FIRST_DEPLOYMENT.md`. Update public documentation
when behavior, configuration, or security requirements change.
