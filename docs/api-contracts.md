# API contracts

Use the `/api` prefix. Send `Authorization: Bearer <access token>` on protected calls. The generated OpenAPI schema at `/openapi.json` describes request and response fields. HTTP 401 means the session is missing or invalid, 403 means the account cannot perform the action, 404 means a record is missing or private, 409 means the action conflicts with current state, 422 means the input failed validation, and 429 means requests are too frequent.

## Implemented in phase one

| Route | Purpose |
| --- | --- |
| `GET /health` | Check API and database connectivity |
| `GET /demo/accounts`, `POST /demo/login` | List and sign in as a sample account when enabled |
| `POST /demo/onboarding` | Start setup with a fresh sample profile when demo mode is enabled |
| `GET /profile`, `PUT /profile` | Read or replace your profile |
| `GET /projects?mine=true` | List projects you belong to |
| `GET /projects` | List other recruiting projects |
| `POST /projects` | Create a recruiting project, its roles and its owner membership |
| `GET /projects/{id}` | Read a workspace if it is recruiting or you are a member |
| `PUT /projects/{id}/roles` | Owner saves role requirements and team size using the workspace’s `roles_version` |

## Team workflow

| Route | Purpose |
| --- | --- |
| `POST /projects/{id}/optimize` | Owner searches eligible students and gets one or more teams, status, shared UTC blocks, explanations and uncovered roles |
| `POST /projects/{id}/proposals` | Owner saves the exact recipients, roles and messages for review |
| `POST /proposals/{id}/approve` | Owner sends the stored proposal once. Replays return the original invitations |
| `GET /projects/{id}/invitations` | Owner reads the latest invitation decisions, with pending items first |
| `GET /inbox` | Recipient reads up to 100 own invitations, with pending items first |
| `POST /invitations/{id}/respond` | Recipient accepts or declines. Repeating the same decision returns the existing result |
| `POST /invitations/{id}/cancel` | Owner cancels a pending invitation and releases its role place |

Role responses include `filled` and `reserved`. Pending invitations reserve places. Proposals expire after 30 minutes and only reserve places once approved. The optional `minimum_shared_blocks` can raise the minimum for a search. The saved project requirements still determine whether an invitation can be sent and accepted.

The roles form can remove a role after any pending invitations have been resolved and if nobody has joined it. A role with a confirmed member or pending invitation keeps its name and skills, and its total places cannot go below the number committed. Invitation activity keeps the original role name. Role edits and invitation decisions use the same project lock.

## Planned routes

| Route | Purpose |
| --- | --- |
| `GET /people` | Find teammates who allow discovery |
| `POST /agent/interpret` | Convert a goal into editable project requirements |
| `POST /projects/{id}/applications`, `POST /applications/{id}/respond` | Submit or decide an application |
| `POST /projects/{id}/join-tokens`, `GET /join/{token}`, `POST /join/{token}` | Create, inspect and confirm a QR invitation |
