# Formation

Formation helps students turn a project idea into a team. This repository is being built in phases for the Microland hiring hackathon.

## What works now

The web app supports demo sign-in, profile editing, project creation and a saved workspace. The team matcher assigns available students to roles based on proficiency and common working time. Owners can try alternatives, lock a proposed assignment, replace a candidate and approve exact invitation messages. Invitees can accept or decline in their inbox. A pending invitation reserves a place, and accepting joins the team.

Synthetic accounts and projects are included. The sidebar stays visible on desktop and opens from **Menu** on phones. The app supports light and dark themes. A Capacitor Android project uses the same web client.

Discover searches projects and people by skill and shared time. **For you** suggests projects based on the student's profile. Students can apply for a role, and project leads can accept or decline in Inbox. Confirmed teams get a kickoff plan. On Home, each idea reply gives feedback and shows relevant projects with open roles. Students can reopen saved ideas on another device or request an editable project draft. Keyword search, starter guidance and a basic draft are available when Groq is unavailable.

Project leads can create single-use QR codes for open roles. Invitees review the project and confirm before joining. The browser can reopen saved workspaces offline, and project forms can save a draft on the device.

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

Open [Formation](http://localhost:5173) for sign-up and sign-in. Once signed in, choose **Set up profile** from the workspace. For the sample accounts, open the separate [demo page](http://localhost:5173/demo) while signed out. Choose **Maya Chen** and open **Campus Carbon Map** to edit roles and try matching. The API creates or upgrades the SQLite database and adds new synthetic profiles without overwriting existing ones. Set `FORMATION_DB_PATH` to a new filename for a fresh demo. By default, local demo sessions end when the API restarts. A stable, randomly generated `FORMATION_DEMO_SECRET` keeps them valid across restarts.

On the demo page, you can also sign in to Maya Chen’s sample account with the public demo email `maya@formation.example` and password `FormationDemo26!`. These credentials work only when `FORMATION_DEMO=1`.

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

- Set `GROQ_API_KEY` in the ignored server `.env` to use Groq for idea replies and requested drafts. The model and daily call limits are also configurable there. Role matching and project creation work with the basic draft template.

- For Supabase Auth, fill in `SUPABASE_URL`, `SUPABASE_PUBLIC_KEY`, `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`. Use the same Supabase project and its publishable key. Set `FORMATION_DEMO=0` before exposing the API publicly. Add your web and Android origins to `FORMATION_ORIGINS`.
- Web users can create an account with Google or email and password. Enable the Google and Email providers in Supabase and keep email confirmation on. Use a [custom email sender](https://supabase.com/docs/guides/auth/auth-smtp) for sign-up emails to real users. Set the web Site URL in Supabase and add the exact `/auth/callback` URL for each environment. For the local preview, use `http://127.0.0.1:5173/auth/callback`. The web host must serve the app on that route. Register the Supabase callback URL in the Google OAuth settings. [Google provider setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
- Open email confirmation in the browser used to sign up. If you confirm in another browser, return to Formation and use your email and password. The Android shell uses email sign-in. Google sign-in from inside Android still needs a browser-to-app return flow.
- For PostgreSQL, set `DATABASE_URL` to a server-only connection string for a dedicated database or Supabase project. The current API connection owns its application tables so it can apply migrations. Supabase API users are blocked from direct table access by row-level security.
- Install [Android Studio and the Android SDK](https://capacitorjs.com/docs/getting-started/environment-setup) to build Android. Set `VITE_API_URL` to an API URL reachable by the device, including the `/api` prefix. Production and shared demo devices should use HTTPS. Then run `npm run android:sync` and `npx cap open android` from `apps/client`.
- Set `VITE_PUBLIC_APP_URL` to the public web address if QR links should open in a device’s regular browser. The Android scanner also understands links created in the local web demo.
- To enable device push, place the Android app’s Firebase `google-services.json` in `apps/client/android/app`. Set the server’s `FORMATION_FCM_SERVICE_ACCOUNT_FILE` and, if needed, `FORMATION_FCM_PROJECT_ID`. Use the same Firebase project for both. Sign in on Android and turn on push in Profile. Updates remain in Inbox while Firebase setup is pending.

### Verification still pending

Android source includes profile editing, biometric unlock, secure session storage, voice input, QR scanning, theme sync and push. Android SDK installation, APK builds, device tests and live push verification are deferred. The web account tests use simulated Supabase responses. Live Google and email sign-up and hosted PostgreSQL still need verification. The offline browser shell is available on the built preview and over HTTPS.

- [Architecture and workflow diagrams](docs/architecture.md)
- [Database diagram](docs/database.md)
- [API contract](docs/api-contracts.md)
- [Architecture decisions](docs/decisions/0001-foundation.md)
- [Team matching and approval decisions](docs/decisions/0002-team-formation.md)
- [SkillBridge reference review](docs/skillbridge-reference.md)
- [Profile setup and project editing decisions](docs/decisions/0003-profile-and-project-flow.md)
- [Discovery, applications, and Groq decisions](docs/decisions/0004-discover-applications-and-groq.md)
- [Measured matching benchmark](docs/matching-benchmark.md)
- [QR and device feature decisions](docs/decisions/0005-qr-and-device-features.md)
- [Demo walkthrough](docs/demo.md)
- [Third-party sign-up assets](docs/third-party-notices.md)
