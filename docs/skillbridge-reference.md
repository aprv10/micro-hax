# SkillBridge reference review

Formation uses SkillBridge as a product reference for student collaboration. Formation’s screens, implementation, data model and tests were written independently.

| Reference pattern | Formation decision |
| --- | --- |
| Students complete profiles, explore projects, see the owner and team, and take the action available to their account. | Keep those steps. Show role requirements and how many places are filled or reserved. Keep owner tools in the project workspace and incoming invitations in the recipient’s inbox. [SkillBridge user journeys](https://github.com/rixensony/CAPSTONE/blob/master/docs/wireframes.md) |
| Discovery filters students by name and skill, and projects by text, skill and status. Both use limited result pages. | Use this pattern for Discover in phase three. Include proficiency and whether someone is offering or learning a skill. Apply discoverability before search results are returned. [SkillBridge API contract](https://github.com/rixensony/CAPSTONE/blob/master/docs/api-contract.md) |
| A student requests a place and the owner decides. Duplicate requests, full teams and unauthorized decisions are explicit error cases. | Phase two supports the reverse direction through owner invitations and recipient decisions. The later application flow will use those same error cases, including self-applications and already-confirmed members. [SkillBridge API contract](https://github.com/rixensony/CAPSTONE/blob/master/docs/api-contract.md) |
| Membership changes after acceptance. The owner can remove other members, and removing a member frees a place. | Formation tracks an exact role for each member. Future removal and reopening must update availability in the same transaction and keep the owner’s place. [SkillBridge API contract](https://github.com/rixensony/CAPSTONE/blob/master/docs/api-contract.md) |
| The test suite covers invalid input, missing authentication, ownership, duplicate requests, final-place transitions and cancellation. The demo data includes multiple students and a pending decision. | Formation uses synthetic profiles with conflicting and shared schedules. Tests create a pending invitation through the normal approval path and verify both accounts’ views, repeat submissions and concurrent writes. [SkillBridge testing record](https://github.com/rixensony/CAPSTONE/blob/master/docs/testing.md) · [SkillBridge demo setup](https://github.com/rixensony/CAPSTONE#quick-start) |

## Architectural improvements in Formation

- SkillBridge’s documented discovery filters help people find each other. Formation adds an independent constraint solver that selects a team using per-role skill thresholds and the time blocks everyone shares. It can keep confirmed or locked people and report roles that cannot be covered.
- Formation checks both role and project capacity. PostgreSQL locks the project row for a write, and SQLite uses a write transaction for the local demo. Approval can be retried without creating duplicate invitations. Accepting updates membership and the invitation together.
- The server stores the exact invitation content that the owner sees before approval. This also gives the future AI workflow a clear handoff from draft to authorized action.
- Formation continues to use React and TypeScript, FastAPI, PostgreSQL, Supabase Auth and Capacitor. SQLite supports local testing. Bounded language assistance and native device features remain part of the agreed plan.
