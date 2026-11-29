# Formation final pass

## Changes

- [x] Show contribution skills in profile setup, Profile, and Discover. Keep older learning-skill records saved for compatibility. Web and Android use the same Profile editor.
- [x] Show recurring availability as seven days with editable time ranges, local time, and a weekly total. Matching still uses two-hour blocks.
- [x] Remove the saved-ideas notice from the Home composer. Add a summary action with a fallback based on the original idea and latest note.
- [x] Add repeatable synthetic people and recruiting projects to the local demo fixture. The sample projects cover several skills and include a role with no skill requirement or minimum shared time for the QR walkthrough.
- [x] Improve QR recovery and provide a pasteable code when the preview address is local. Membership still requires an explicit confirmation.
- [x] Keep loaded Inbox entries visible when a refresh fails. Refresh related views after a decision and show a clear message when updates need a connection.

## Core feature review

| Feature | Status from source review | Manual result |
| --- | --- | --- |
| Web forms, search, filters, dashboards | Implemented. Home loads projects and profile at the same time. | A confirmed Supabase account opened Home, finished profile setup with two Monday ranges and one skill, reopened the Profile editor, and found Equipment Library with search and a skill filter. Workspace speed was not measured. |
| Light and dark themes | Implemented. The browser remembers the choice. Android updates its system bars. | Switched themes and confirmed the browser kept the setting after reload. Android system bars were reviewed in source. |
| Bounded assistant | Implemented. Idea replies give feedback and recommendations from real open roles. Separate actions request a summary or draft. The team matcher uses saved skills and availability and gives reasons. | Live Groq returned feedback, recommendations with reasons, a summary and an editable project draft in the browser. The draft was not created as a project. A separate synthetic walkthrough returned two team options and skill reasons. |
| Approval and membership | Implemented. A project lead reviews exact invitation recipients and messages before sending. QR preview and confirmation are separate. The server checks capacity and eligibility again. | Verified the exact message and empty Inbox before approval on synthetic accounts. Opened a real join link in the browser, confirmed the role and saw the new member in the workspace. A separate synthetic check rejected a reused code and recorded an update for the lead. The debug APK opened from a Formation QR link on the Pixel 9 emulator. Camera scanning remains to be checked. |
| Inbox | Implemented. Invitations, applications, and team updates are account-specific. | Opened the Updates tab in the signed-in browser. On synthetic accounts, an approved invitation appeared as pending and could be accepted. A submitted application appeared in the lead's Inbox and could be accepted. |
| Offline cache | Implemented. Recently opened profiles, project lists, workspaces and team plans are cached per account. Drafts can be saved locally. Android stores cached records encrypted. | Offline reload and cache removal after sign-out still need a manual walkthrough. |
| Android biometric unlock | Implemented with Android Keystore and a biometric prompt. | Enrollment, app restart, and fingerprint unlock still need a manual walkthrough on a configured device. |
| Android push notifications | Implemented through Firebase. The current local build lacks client Firebase configuration and the local server lacks Firebase credentials. Inbox updates are independent of push delivery. | Device delivery and opening the destination from a notification still need Firebase configuration and a manual walkthrough. |

The local preview uses SQLite and has 12 synthetic profiles and 7 synthetic projects. Hosted PostgreSQL and Firebase delivery need their own working configuration. The web and Android debug builds completed. No automated suites ran.
