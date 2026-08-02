---
title: Family Tree Local-Only MVP
description: Archived documentation and architecture for the original v0.0.1 local-only release
---

## Archived Release

This file preserves the original local-only Family Tree MVP and its architecture.
The source for this release is commit `e9524e6` (`General enhancements and bug
fixes. Added example data and screenshots. (#1)`) and the intended release tag is
`v0.0.1`. See the current [README.md](README.md) for the maintained dual-mode
application.

## Original Overview

Family Tree v0.0.1 is an interactive React, TypeScript, and D3.js application with
offline-first local file storage. It manages family members, photos, relationships,
network visualizations, and hierarchical trees without a hosted service.

## Original Features

- Add, edit, and delete family members with detailed information
- Upload, crop, and optimize photos as WebP files
- Define parent, child, spouse, partner, sibling, step, and extended relationships
- Explore a D3.js network with pan, zoom, drag, selection, and force simulation
- Display a hierarchical tree focused on a selected person
- Save directly to a user-selected local folder
- Retain a backup copy of project data in browser local storage

## Run the Archived Release

### Pre-Built Windows Edition

1. Download the source archive for the `v0.0.1` release.
2. Open the `dist` folder.
3. Double-click `Family-Tree.bat`.
4. Use Chrome or Edge when prompted.

The pre-built edition requires no Node.js installation.

### Build from Source

Requirements:

- Node.js 18 or newer
- npm
- Chrome, Edge, or another browser with the File System Access API

```powershell
git clone https://github.com/maheshmj24/family-tree.git
Set-Location family-tree
git switch --detach v0.0.1
npm install
npm run dev
```

Open `http://localhost:5173`.

## Local Data Layout

The original application requires a selected folder containing both the JSON file
and photo directory:

```text
family-data/
|-- family-tree.json
`-- photos/
    |-- person1.webp
    `-- person2.webp
```

Photos are optimized to 200 by 200 pixel WebP files of approximately 50 KB. The
browser writes the tree and photos through the File System Access API.

## Original Architecture

```mermaid
flowchart LR
  Browser[React application]
  Folder[(Selected local folder)]
  Browser -->|File System Access API| Folder
    Browser -->|Backup tree JSON| Storage[(Browser local storage)]
    Browser --> D3[D3.js visualizations]
```

The original architecture decisions were:

- D3.js for flexible force-directed and hierarchical visualizations
- File System Access API for user-controlled persistence without a server
- Browser local storage as a JSON backup
- Mantine UI for typed interface components
- Vite for local development and production builds

Local photo editing requires File System Access API support. The primary
browser targets were Chrome 86 or newer and Edge 86 or newer.

## Create the V0 Release Tag

Git tags identify commits, not branches. Create `v0.0.1` on the last local-only
commit before merging the hosted implementation. The command remains valid after
a merge and can run from any branch because it names commit `e9524e6` explicitly.

```powershell
git fetch origin main
git show --no-patch --oneline e9524e6
git tag -a v0.0.1 e9524e6 -m "Family Tree local-only MVP"
git push origin v0.0.1
```

Expected verification output begins with `e9524e6 General enhancements and bug
fixes`. Confirm the tag points to that commit:

```powershell
git show --no-patch --decorate v0.0.1
```

### Publish a GitHub Release

After pushing the tag, create a release from the GitHub website:

1. Open the repository.
2. Select **Releases**, then **Draft a new release**.
3. Choose the existing tag `v0.0.1`.
4. Set the title to `Family Tree v0.0.1 - Local-Only MVP`.
5. Describe it as the final local-only release.
6. Attach a tested ZIP of the pre-built `dist` folder when a downloadable Windows
   edition is required.
7. Publish the release.

GitHub CLI can create the same release after `gh auth login`:

```powershell
gh release create v0.0.1 `
  --repo maheshmj24/family-tree `
  --title "Family Tree v0.0.1 - Local-Only MVP" `
  --notes "Final local-only release using browser file-system storage."
```

> [!IMPORTANT]
> Create and push this tag before moving `main` to the hosted version if you want
> the GitHub history to show a clear release boundary. Do not tag the V2 merge
> commit as `v0.0.1`.
