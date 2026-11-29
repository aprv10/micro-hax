# API contracts

Use the `/api` prefix. Send `Authorization: Bearer <access token>` on protected calls. The generated OpenAPI schema at `/openapi.json` describes request and response fields. HTTP 401 means the session is missing or invalid, 403 means the account cannot perform the action, 404 means a record is missing or private, 409 means the action conflicts with current state, 422 means the input failed validation, and 429 means requests are too frequent.

## Implemented in phase one

| Route | Purpose |
| --- | --- |
| `GET /health` | Check API and database connectivity |
| `GET /demo/accounts`, `POST /demo/login` | List and sign in as a sample account when enabled. Login accepts `account` or the demo `email` and `password`. |
| `POST /demo/onboarding` | Create a fresh sample session for browser tests when demo mode is enabled |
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
| `GET /projects/{id}/recruitment` | Owner reads the project's applications and invitations, role labels, fit explanations, and GitHub links supplied by candidates |
| `GET /inbox` | Recipient reads up to 100 own invitations, with pending items first |
| `POST /invitations/{id}/respond` | Recipient accepts or declines. Repeating the same decision returns the existing result |
| `POST /invitations/{id}/cancel` | Owner cancels a pending invitation and releases its role place |

Role responses include `filled` and `reserved`. Pending invitations reserve places. Proposals expire after 30 minutes and only reserve places once approved. The optional `minimum_shared_blocks` can raise the minimum for a search. The saved project requirements still determine whether an invitation can be sent and accepted.

The roles form can remove a role after any pending invitations have been resolved and if nobody has joined it. A role with a confirmed member or pending invitation keeps its name and skills, and its total places cannot go below the number committed. Invitation activity keeps the original role name. Role edits and invitation decisions use the same project lock.

Recruitment uses five fit classes. **No evidence** covers missing role skill evidence, closed roles and roles without skill requirements. **Limited fit** means fewer than half the primary skills reach the requested level. **Partial fit** means at least half reach that level, with some skills or shared time still missing. **Good fit** meets all primary requirements and the schedule shared with the confirmed team. **Strong fit** also exceeds a skill level or meets a preferred skill. When a role lists only preferred skills, they serve as the primary skills for the comparison. Ratings reflect current profiles and help the owner review entries. Final decisions still use the application's existing acceptance rules and capacity checks.

## Discovery, applications, and drafts

Search accepts `q`, `skill`, `proficiency`, `shared_blocks`, `sort`, `page` and `limit`. Skill proficiency applies to people results. Search returns a bounded page and a flag for the next page. Shared blocks are two hours each.

| Route | Purpose |
| --- | --- |
| `GET /discover/projects` | Search projects with available roles and see shared time and skill fit |
| `POST /discover/recommendations` | Find up to eight recruiting projects from a written `goal`, or use the signed-in student's profile with an empty object. Each result includes reasons and a source. |
| `GET /discover/people` | Search students who opted into discovery |
| `POST /projects/{id}/applications` | Send a message and apply for an unreserved role place |
| `GET /applications` | Read applications you sent or received as a project lead |
| `POST /applications/{id}/respond`, `POST /applications/{id}/withdraw` | Decide an application as the lead or withdraw it as the student |
| `POST /agent/interpret` | Prepare an editable project draft using Groq, the saved draft cache, or a basic template |
| `GET /projects/{id}/plan` | Show confirmed members their shared time and suggested kickoff plan |

## Saved idea conversations

| Route | Purpose |
| --- | --- |
| `GET /idea-conversations?page=1` | List the account's saved ideas, latest activity first, up to 20 per page |
| `POST /idea-conversations` | Start and save a conversation with a client-generated UUID `id` and the first `message` |
| `GET /idea-conversations/{id}` | Read the last 20 turns. Pass `before` with a turn position to read earlier turns. |
| `POST /idea-conversations/{id}/turns` | Send a `message`, request an editable draft with a null message, or send `action: summarize` with a null message to recap the idea. Send the current `version` and a unique `request_id`. |
| `DELETE /idea-conversations/{id}` | Remove the account's conversation and generated drafts |

A reply includes feedback and up to three projects that still have open roles when read. A draft reply contains a project that can be opened in the editor. A recap sets `summary` to true and puts the recap in `feedback`. Saving an idea never creates a project. The API returns 404 for another account's ideas and 409 when a different send has changed the conversation. Retrying a completed send with the same request ID and input returns the saved conversation.

## QR and device updates

| Route | Purpose |
| --- | --- |
| `GET /projects/{id}/join-tokens`, `POST /projects/{id}/join-tokens` | List a project’s QR codes or issue a code as its lead. Raw codes appear only in the issue response. |
| `POST /projects/{id}/join-tokens/{code_id}/revoke` | Revoke an unused QR code as the lead |
| `POST /join/preview`, `POST /join/confirm` | Look up a code, then confirm the matching project and role |
| `GET /notifications` | Read only your team updates |
| `POST /devices/register`, `POST /devices/remove` | Register or remove a device for your account |

A code can succeed only once, with safe repeats by the former recipient. Expired, revoked and used codes return HTTP 410. Confirming rechecks identity, eligibility and seats under the project lock.
