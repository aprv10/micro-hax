# Formation architecture decisions

These decisions guide the project. See the [team matching and invitation decision](0002-team-formation.md) for the implemented workflow. Language assistance, offline storage and push are planned for later phases.

| Context | Decision and trade-off | When to revisit |
| --- | --- | --- |
| Web and Android in a day | Use Capacitor with shared React screens and an Android bridge for device features. This limits duplicate work, while device testing still requires Android tooling. | Device workflows outgrow the bridge. |
| One deployment and a small team | Use a modular FastAPI application instead of separate services. The solver has a time limit and no network dependencies. | API latency shows sustained pressure from concurrent solves. |
| Membership contention | Use relational tables with project row locking in PostgreSQL. SQLite serializes local writes for a repeatable demo. A document store would require additional coordination for role capacity and membership. | Measured lock contention calls for more granular locking. |
| Team-wide compatibility | Use integer constraint optimization instead of individual ranking. Rankings miss shared working time and can spend a flexible candidate on the wrong role. Time and input limits may leave a partial solution. | Larger pools need a different retrieval or solving strategy. |
| Free-tier AI | Use one bounded workflow, structured outputs, cached goal interpretation and deterministic templates. Independent agents would add calls and make failures harder to predict. | Provider requirements or the number of language tasks changes. |
| Explicit approval | Store the exact invitation payload and execute it once in a transaction. The UI must show the stored proposal for review. | Additional action types need their own validation and execution. |
| Caching and updates | Cache reads per account and keep drafts locally. Poll shared records and write notification events in the membership transaction. Avoid offline acceptance conflicts. | Polling traffic or update delays become significant. |
| Authentication | Use Supabase access tokens for hosted accounts and explicitly enabled, signed sessions for synthetic local accounts. Authorization stays in API services with row policies closing direct Supabase table access. | Additional identity providers or access paths are needed. |
