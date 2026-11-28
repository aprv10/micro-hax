# Formation

Formation helps students assemble teams for a project, find a role to contribute to, or fill gaps on an existing team. An account can own one project and contribute to another.

## Product requirements

- Web and Capacitor Android app, with a native profile screen, biometric unlock, secure session storage, voice, QR scanning, push and notification links.
- Light and dark themes, cached offline reads and local drafts.
- Profile and onboarding, project discovery and applications, team optimization, explicit invitation approval, inbox and confirmed team workspace. QR joins require confirmation.
- Public repository, tested demo and application and database diagrams. Push, publish or deploy only with explicit authorization.

## Technical guide

- `apps/client` owns React, Vite, TypeScript, React Router, TanStack Query and the Android bridge. Use neutral surfaces, Inter, a compact desktop sidebar and mobile bottom navigation. Support keyboard use and show offline, empty and error states.
- `backend/app` owns FastAPI, Pydantic contracts, authentication and authorized domain operations. `matching` owns deterministic OR-Tools CP-SAT assignment and explanations. `agent` owns bounded language tasks and action proposals. `database` owns SQL migrations and synthetic fixtures. `benchmarks` holds reproducible evaluations.
- Accounts have profiles with skills, portfolio and availability. Projects have roles, members, invitation proposals and invitations. SQLite supports the local demo and PostgreSQL is the shared database target. Later phases add applications, QR tokens and a notification outbox.
- Use AI to interpret intent. Use application services for permissions, scoring, decisions and writes. Groq is the first planned provider behind a configurable server interface. Aim for one call for an idea and at most two calls per workflow, with timeouts, rate limits and templates when AI is unavailable. Keep secrets and unnecessary candidate data out of prompts.
- Require authorization on the server. Verify Supabase tokens, check ownership, keep private data private, confirm the exact proposed invitation payload, and enforce capacity inside a database transaction. Keep offline server data account scoped, and clear it on logout.
- Read this guide, [architecture](docs/architecture.md), [database](docs/database.md), [API contracts](docs/api-contracts.md), and [decisions](docs/decisions/) before edits. See the [SkillBridge review](docs/skillbridge-reference.md) for discovery and application patterns. Keep changes within the owning module, coordinate shared contract changes, preserve teammate work, and update docs and status when behavior changes.

## Development and status

See [README](README.md) for commands and `.env.example` for setting names. Verify the backend with `python -m pytest backend/tests` and the client with `npm run build` and `npm run test:e2e` from `apps/client`.

Phase one covers sign-in, profile editing and project creation. Phase two covers matching, invitation approval and recipient decisions in the workspace and inbox. Phase three covers Discover, role applications, the concierge and matching benchmarks. See the [README](README.md) for build status and current gaps.

Done means the normal paths work with persisted state, authorization and failure cases are tested, the UI has been checked on desktop and mobile, device features have been checked on Android where possible, and diagrams and demo steps match the implementation.
