---
title: Specifications and Planning Records
description: Policy and index for Spec Kit design artifacts and HVE Core working records
ms.date: 2026-08-02
ms.topic: reference
---

## Purpose

The `specs/` directory contains curated product and architecture records that are
useful to maintainers and developers creating their own family-tree deployment.
These files began as Spec Kit artifacts and remain valid design history after the
project moved to HVE Core.

## Current Specification

`001-secure-hosted-v2/` contains the authoritative as-built requirements, data
model, API contract, and quickstart for owner-only Azure hosting, GitHub-backed
storage, dual local/hosted operation, and responsive access.

Files prefixed with `original-` preserve the May 2026 Spec Kit draft, research,
plan, quickstart, and task list. They provide decision history only. Their paths,
assumptions, contracts, and completion checkboxes do not override `spec.md`, the
current API contract, repository tests, or deployment documentation.

The current deployment procedure is [First-Time
Deployment](../docs/FIRST_DEPLOYMENT.md). Security and operational guidance there
supersedes every historical deployment example.

## Publication Policy

Commit these artifacts to the public repository after reviewing them:

- Product specifications and acceptance criteria under `specs/`
- Architecture decisions and sanitized technical research
- API contracts, data models, migration notes, and contributor-facing plans
- Example data that contains no real family or identity information

Do not commit these artifacts:

- `.specify/` local Spec Kit tooling state
- `.copilot-tracking/` HVE execution logs, subagent output, and scratch plans
- `.copilot-azure/` Azure session state and subscription metadata
- `api/local.settings.json`, tokens, user IDs, invitation links, or real family
  data

Promote durable conclusions from HVE research into `docs/`, `specs/`, or an
architecture decision record before publishing. This keeps the public history
useful without exposing machine-specific paths, account metadata, or transient
agent reasoning.

## Maintaining Historical Specs

Do not delete a specification because the implementation workflow changed. Add a
status note or a successor document when requirements evolve. Preserve old task
lists for traceability, but create new implementation plans in the active workflow
instead of rewriting history to imply that every original task was completed.
