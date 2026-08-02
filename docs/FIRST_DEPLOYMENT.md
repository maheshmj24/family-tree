---
title: First-Time Deployment
description: Fresh deployment guide for a private single-owner Family Tree instance on Azure Static Web Apps
ms.date: 2026-08-02
ms.topic: tutorial
---

## Deployment Result

This procedure creates a private, single-owner deployment with no family data or
credentials in the public application repository.

```mermaid
flowchart LR
    Owner[Owner browser] -->|GitHub sign-in| SWA[Azure Static Web Apps]
    SWA -->|owner role| API[Managed Functions API]
    API -->|fine-grained PAT| Data[(Private GitHub data repository)]
```

The design targets the Azure Static Web Apps Free plan and GitHub Free. Confirm
current service limits before deployment.

## Prerequisites

- An Azure subscription
- A GitHub account
- A fork or clone of this application repository
- Azure CLI authenticated with `az login`
- GitHub CLI authenticated with `gh auth login`, or access to repository settings
- Node.js 22 and npm

## 1. Prepare the Application Repository

Clone your application repository and verify the hosted build before creating cloud
resources:

```powershell
git clone https://github.com/YOUR-ACCOUNT/family-tree.git
Set-Location family-tree
npm install
npm run build:hosted
npm install --prefix api
npm test --prefix api
npm run build --prefix api
```

The application repository may be public because it contains code and example data
only. Do not add real family records or secrets.

## 2. Create the Private Data Repository

Create a separate private repository named `family-tree-data`. Add this structure:

```text
family-tree.json
photos/.gitkeep
```

Initialize `family-tree.json` with:

```json
{
  "people": [],
  "relationships": []
}
```

When migrating an existing local tree, copy its `family-tree.json` and `photos/`
contents into this private repository instead.

## 3. Create a Fine-Grained GitHub Token

Create a fine-grained personal access token with these limits:

- Repository access only to `family-tree-data`
- Repository permission `Contents: Read and write`
- A finite expiration date

Record the token in a password manager until the Azure application setting is
configured. Do not use a classic token or expose the token to Vite variables,
browser storage, source, or logs.

## 4. Create the Static Web App

In the Azure portal, create an Azure Static Web App with the Free plan. Connect
the application repository and use these build settings:

| Setting         | Value                  |
| --------------- | ---------------------- |
| App location    | `/`                    |
| API location    | `api`                  |
| Output location | `dist`                 |
| App build       | `npm run build:hosted` |
| API build       | `npm run build`        |

The workflow in `.github/workflows/azure-static-web-apps.yml` deploys pushes and
pull requests targeting `main`. It expects the deployment token in the repository
secret `AZURE_STATIC_WEB_APPS_API_TOKEN`. Azure normally creates this secret when
you connect the repository during resource creation.

### Reuse an Unconnected Resource

For an existing Static Web App that is not connected to GitHub, transfer its
deployment token directly into the repository secret:

```powershell
$deploymentToken = az staticwebapp secrets list `
  --name YOUR-SWA-NAME `
  --resource-group YOUR-RESOURCE-GROUP `
  --query properties.apiKey `
  --output tsv

gh secret set AZURE_STATIC_WEB_APPS_API_TOKEN `
  --repo YOUR-ACCOUNT/family-tree `
  --body $deploymentToken

Remove-Variable deploymentToken
```

You can also perform the first deployment directly before connecting GitHub
Actions. Build the application as described in step 1, then run:

```powershell
$env:SWA_CLI_DEPLOYMENT_TOKEN = az staticwebapp secrets list `
  --name YOUR-SWA-NAME `
  --resource-group YOUR-RESOURCE-GROUP `
  --query properties.apiKey `
  --output tsv

try {
  npx swa deploy ./dist `
    --api-location ./api `
    --api-language node `
    --api-version 22 `
    --swa-config-location . `
    --env production
} finally {
  Remove-Item Env:SWA_CLI_DEPLOYMENT_TOKEN -ErrorAction SilentlyContinue
}
```

The repository workflow is still required for automatic deployments after this
one-time bootstrap.

> [!CAUTION]
> Do not print or paste the deployment token into source, documentation, chat, or
> command history. Reset it in Azure if it is exposed.

## 5. Complete the First Deployment

Commit the hosted implementation and workflow, then merge or push them to `main`.
Open the repository Actions page and wait for the `Azure Static Web Apps CI/CD`
workflow to succeed.

Role management is available only after content has been deployed successfully at
least once. The initial deployment remains fail-closed:

- `/.auth/login/github`, `/.auth/logout`, and `/.auth/me` permit authentication
- The application and every `/api/*` route require the `owner` role
- Every Function rejects access until `OWNER_USER_ID` is configured

A forbidden response for `/` is expected at this stage.

## 6. Identify and Invite the Owner

Open this URL, replacing the hostname:

```text
https://YOUR-HOSTNAME/.auth/login/github?post_login_redirect_uri=/.auth/me
```

Sign in with the GitHub account that will own the deployment. Record the
`clientPrincipal.userId` value returned by `/.auth/me`.

In the Static Web App resource:

1. Open role management.
2. Select GitHub and enter the account's GitHub username in **User handle**. Use
   the login shown in the GitHub profile URL, not an email address or display name.
3. Assign the custom role `owner`.
4. Open the generated invitation link while signed in to that account.
5. Accept the invitation.

Do not grant `owner` to other accounts. A future shared-access feature should use
a separate role and explicit API permissions.

### Recover from a 403 After Acceptance

A 403 page after opening the invitation does not always mean acceptance failed.
Return to role management and refresh the user list:

- If the GitHub user appears with the `owner` role, acceptance succeeded. Open
  `/.auth/logout`, sign in again through `/.auth/login/github`, and reload the app
  so the new role is included in a fresh session.
- If the user does not appear, generate a new invitation. Confirm the selected
  domain, exact GitHub username, and expiration, then open the link while signed
  in to that same GitHub account. A private browser window helps avoid using a
  different cached GitHub identity.

Do not reuse an expired invitation link.

## 7. Configure Application Settings

Add these settings to the Static Web App configuration:

| Name                      | Value                              |
| ------------------------- | ---------------------------------- |
| `GITHUB_PAT`              | Fine-grained data repository token |
| `GITHUB_REPO_OWNER`       | Data repository owner              |
| `GITHUB_REPO_NAME`        | `family-tree-data`                 |
| `GITHUB_REPO_BRANCH`      | `main`                             |
| `OWNER_USER_ID`           | Value returned by `/.auth/me`      |
| `OWNER_IDENTITY_PROVIDER` | `github`                           |

Save the settings, then redeploy or restart the application.

## 8. Verify the Deployment

Use disposable data before importing real family records:

1. Confirm an anonymous browser is redirected to GitHub sign-in.
2. Confirm the invited owner can load the application.
3. Add a person and photo, then verify commits in the private data repository.
4. Edit and delete the photo from a mobile browser.
5. Request `/api/tree` with another authenticated GitHub account and confirm access
   is denied.
6. Log out and confirm the application and direct API requests are unavailable.
7. Rotate the data repository token and verify the replacement works.

## Local Hosted-Mode Testing

Copy `api/local.settings.json.example` to `api/local.settings.json`, replace its
placeholders, and start the authentication emulator:

```powershell
Copy-Item api/local.settings.json.example api/local.settings.json
npx swa start http://localhost:5173 --api-location api --run "npm run dev:hosted"
```

Use the configured `OWNER_USER_ID` and add `authenticated` and `owner` roles in
the local authentication emulator. The destination settings file is ignored by
Git.

## Backup and Recovery

Clone or archive the private data repository periodically. Restore
`family-tree.json` and `photos/` from a known commit when recovery is required.
Git history is useful recovery, but it is not an independent backup. Keep at least
one encrypted copy outside GitHub.

## Existing Project Resource

The project currently uses the Free-plan `swa-family-tree` resource in East Asia
at `zealous-bay-0087c2a00.7.azurestaticapps.net`. At the time this guide was
written, its first content deployment was complete and owner-only routes were
active. It had no repository connection or application settings, so owner setup
and GitHub Actions configuration were still pending.

Resource-specific hostnames are safe to document. Never commit its deployment
token, data repository token, invitation link, or owner user ID.
