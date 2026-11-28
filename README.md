# Formation

Formation helps students turn a project idea into a team. This repository is being built in phases for the Microland hiring hackathon.

## What works now

The web app supports demo sign-in, profile editing, project creation and a saved workspace. The team matcher assigns available students to roles based on proficiency and common working time. Owners can try alternatives, lock a proposed assignment, replace a candidate and approve exact invitation messages. Invitees can accept or decline in their inbox. A pending invitation reserves a place, and accepting joins the team.

Synthetic accounts and projects are included. Screens use a desktop sidebar or mobile bottom navigation and support light and dark themes. A Capacitor Android project uses the same web client.

### Run locally without Docker

Use Node.js 22 or newer and Python 3.12. Run these commands from the repository root in PowerShell.

```powershell
python -m venv .venv
./.venv/Scripts/python -m pip install -r backend/requirements.txt
Copy-Item .env.example .env
./.venv/Scripts/python -m uvicorn backend.app.main:app --env-file .env --reload
```

Open a second terminal.

```powershell
cd apps/client
npm ci
npm run dev
```

Open [Formation](http://localhost:5173). Select **Try profile setup** for the first-time experience, or choose **Maya Chen** and open **Campus Carbon Map** to edit roles and try matching. The API creates or upgrades the SQLite database and adds new synthetic profiles without overwriting existing ones. Set `FORMATION_DB_PATH` to a new filename for a fresh demo. By default, local demo sessions end when the API restarts. A stable, randomly generated `FORMATION_DEMO_SECRET` keeps them valid across restarts.

### Verify locally

```powershell
./.venv/Scripts/python -m pytest backend/tests
cd apps/client
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser tests start their own API and client. To use installed Chrome instead of downloading Chromium, run `$env:FORMATION_BROWSER_CHANNEL='chrome'` before the browser tests.

Verification uses SQLite and Chrome. Tests cover account separation, profile and project persistence, matching under skill and schedule constraints, exact approval, concurrent writes and invitation decisions across browser sessions. The Android build requires Java and an Android SDK.

### Hosted accounts and Android

- For Supabase Auth, fill in `SUPABASE_URL`, `SUPABASE_PUBLIC_KEY`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`. Use the same Supabase project and its publishable key. Set `FORMATION_DEMO=0` before exposing the API publicly. Add your web and Android origins to `FORMATION_ORIGINS`.
- For PostgreSQL, set `DATABASE_URL` to a server-only connection string for a dedicated database or Supabase project. The current API connection owns its application tables so it can apply migrations. Supabase API users are blocked from direct table access by row-level security.
- Install [Android Studio and the Android SDK](https://capacitorjs.com/docs/getting-started/environment-setup) to build Android. Set `VITE_API_URL` to an API URL reachable by the device, including the `/api` prefix. Production and shared demo devices should use HTTPS. Then run `npm run android:sync` and `npx cap open android` from `apps/client`.

### Remaining phases

3. **Discovery and concierge.** Add search, applications, project planning, and a quota-limited Groq provider for turning a goal into a structured draft. Measure the optimizer against individual ranking and greedy assignment.
4. **Android capabilities and demo.** Add a native profile screen, biometric unlock and secure storage, voice, QR joining, push notifications and offline reads. Test on a device and rehearse the cross-device demo.

Hosted Supabase, PostgreSQL and Android device behavior require separate verification. Android sign-in currently stays in memory until secure storage is implemented. The browser requires a connection to its API.

- [Architecture and workflow diagrams](docs/architecture.md)
- [Database diagram](docs/database.md)
- [API contract](docs/api-contracts.md)
- [Architecture decisions](docs/decisions/0001-foundation.md)
- [Team matching and approval decisions](docs/decisions/0002-team-formation.md)
- [SkillBridge reference review](docs/skillbridge-reference.md)
- [Profile setup and project editing decisions](docs/decisions/0003-profile-and-project-flow.md)
- [Demo walkthrough](docs/demo.md)
