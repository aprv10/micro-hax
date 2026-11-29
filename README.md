# Formation

Formation helps students turn an idea into a project team. Start a project, find an open role, or recruit teammates by skill and shared weekly availability. The same workspace runs on the web and in a Capacitor Android app.

| Workflow | What you can do |
| --- | --- |
| Explore an idea | Get feedback and links to recruiting projects with reasons for each match. Request a summary or an editable draft. |
| Find a role | Search projects or people, filter by skill and shared time, and track applications in Inbox. |
| Build a team | Compare team suggestions, review the exact invitation messages, and approve them before sending. |
| Join from a QR code | Review the project and role, then confirm. Codes expire and can be used once. |

Groq helps interpret ideas. Formation checks real project openings, calculates skill and schedule fit, and handles all writes through the normal application rules. Drafting an idea does not create a project or send an invitation.

## Run locally

You need Node.js 22+, Python 3.12, and a Supabase project for browser sign-in. The commands below are for PowerShell on Windows.

From the repository root, create the environment file and install the API dependencies.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
python -m venv .venv
./.venv/Scripts/python -m pip install -r backend/requirements.txt
```

In the root `.env`, use the **same Supabase project URL and publishable key** for both the API and the web client.

| Settings | Value |
| --- | --- |
| `SUPABASE_URL` and `VITE_SUPABASE_URL` | Supabase project URL |
| `SUPABASE_PUBLIC_KEY` and `VITE_SUPABASE_KEY` | Supabase publishable key |
| `GROQ_API_KEY` | Optional server key for live idea feedback, summaries, and drafts. The app has basic fallbacks. |
| `DATABASE_URL` | Optional server-only PostgreSQL connection string. Leave blank for local SQLite. |
| `FORMATION_DEMO` | Set to `1` locally to add synthetic profiles and projects. Set to `0` before exposing the API publicly. |

Enable the Email provider in Supabase and add `http://127.0.0.1:5173/auth/callback` to its allowed redirect URLs. Configure the Google provider separately if you want Google sign-in on the web. Keep server credentials in the ignored `.env`. Only public values belong in `VITE_*` settings. [Supabase redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) · [Google provider setup](https://supabase.com/docs/guides/auth/social-login/auth-google)

Start the API from the repository root.

```powershell
./.venv/Scripts/python -m uvicorn backend.app.main:app --env-file .env --reload
```

In a second terminal, start the web client.

```powershell
cd apps/client
npm ci
npm run dev -- --host 127.0.0.1
```

Open [Formation](http://127.0.0.1:5173/) and create an account. Open the confirmation email in the browser used for sign-up, then choose **Set up profile**. The [API health endpoint](http://127.0.0.1:5173/api/health) should return `{"status":"ok"}`. If the sign-in form says the site is unconfigured, check the two `VITE_SUPABASE_*` values and restart Vite. Rebuild if you are serving a compiled preview.

## Demo walkthrough

With `FORMATION_DEMO=1`, the API adds **28 synthetic profiles and 10 recruiting projects** without overwriting existing records. Use your own signed-in account for the browser walkthrough. To see teammate suggestions for a FinTech project, try roles that need React and JavaScript, Python and REST APIs, or pitch deck design. Several sample teammates share Saturday 1:30–3:30 p.m. IST. Add a time you can share in **Profile → Availability** if your project requires shared hours.

1. **Set up a profile.** Add a skill you can offer and choose one or more weekly time ranges. Open Discover and search for **Equipment Library**, then filter by **SQLite**.
2. **Work through an idea.** On Home, enter “Help students share surplus food after campus events.” Look for **Campus Food Share** and the reason it matched. Choose **Summarize idea** or open an editable draft with **Draft a project**.
3. **Recruit or join.** Create a project with an open role. Compare team suggestions and review the invitation text before approving it. To show QR joining, issue a code and use a second eligible account to preview and confirm the role. Check the project workspace and Inbox afterward.

## Android

Use Android Studio, JDK 21, and Android SDK 36. Profile editing uses the same pencil button as the web app. Android settings contains biometric unlock and push controls.

**Emulator with the local preview.** Keep the web client and API running. With the emulator connected, run the following from `apps/client`, then choose the emulator and click **Run** in Android Studio.

```powershell
adb reverse tcp:5173 tcp:5173
$env:FORMATION_ANDROID_EMULATOR='1'
npm run android:sync
npx cap open android
```

If multiple devices are connected, use `adb -s DEVICE_ID reverse tcp:5173 tcp:5173`. The emulator build signs in with email and loads the running preview.

**Bundled APK or offline startup.** Leave `FORMATION_ANDROID_EMULATOR` unset. Set `VITE_API_URL` in the root `.env` to a device-reachable HTTPS URL ending in `/api`, add the Android origin to `FORMATION_ORIGINS`, and run `npm run android:sync` again. A missing API URL can produce **“Formation returned an unexpected response”** after sign-in. Set `VITE_PUBLIC_APP_URL` to your public site if QR links should open directly in another device’s browser.

**Push notifications.** Place the Firebase `google-services.json` in `apps/client/android/app` and set `FORMATION_FCM_SERVICE_ACCOUNT_FILE` on the API server. Both must use the same Firebase project. Students can turn on push under **Profile → Android settings**. Team updates still appear in Inbox when push is unavailable.

## Verification and development

The final walkthrough confirmed Supabase email sign-up and sign-in, profile setup, search and filters, live Groq feedback, summaries and drafts, explicit invitation approval, Inbox decisions, and a QR join. The Android debug APK opened a Formation deep link on a Pixel 9 emulator. Offline caching and biometric unlock are implemented. Offline recovery, camera scanning, biometric unlock, live Firebase delivery, Google sign-in and hosted PostgreSQL still need a dedicated walkthrough. [Final-pass checklist](docs/final-pass.md)

Run these checks when needed.

```powershell
./.venv/Scripts/python -m pytest backend/tests
cd apps/client
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts a local API and client and simulates the account service. Set `$env:FORMATION_BROWSER_CHANNEL='chrome'` before running it to use installed Chrome.

| Area | Where to look |
| --- | --- |
| React, Vite and Capacitor client | [apps/client](apps/client) |
| FastAPI, authorization and team matching | [backend/app](backend/app) |
| SQLite and PostgreSQL schema and synthetic fixtures | [database](database) |
| System and workflow diagrams | [Architecture](docs/architecture.md) · [Database](docs/database.md) |
| API and team selection | [API contract](docs/api-contracts.md) · [Matching benchmark](docs/matching-benchmark.md) · [Design decisions](docs/decisions) |
