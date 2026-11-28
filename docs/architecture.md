# Application architecture

## Current application

```mermaid
flowchart LR
    Browser[Web browser] --> Client[React client]
    Android[Capacitor Android project] --> Client
    Client --> API[FastAPI]
    API --> Auth[Supabase token verification or local demo sign-in]
    API --> Services[Profile, project and invitation services]
    API --> Matching[OR-Tools team matcher]
    Services --> DB[(SQLite locally, PostgreSQL when configured)]
```

FastAPI, profiles and projects run as one application. The API checks the identity on each protected request. Creating a project stores its roles, skill requirements and owner membership in one transaction. The web path has local verification. See the [README](../README.md) for hosted and Android verification status.

```mermaid
sequenceDiagram
    actor Student
    participant Client as React
    participant API as FastAPI
    participant DB as Database
    Student->>Client: Sign in
    Client->>API: Request own profile
    API->>DB: Read or create profile
    Student->>Client: Enter project and role requirements
    Client->>API: Submit the project
    API->>DB: Store project, roles and owner together
    API-->>Client: Return the new workspace
    Student->>Client: Reload the workspace
    Client->>API: Request the saved project
```

## Team workflow

```mermaid
flowchart LR
    Requirements[Saved project requirements] --> Solver[Deterministic team optimizer]
    Solver --> Results[Assignments and computed reasons]
    Results --> Proposals[Exact invitation messages]
    Proposals --> Approval[User approves messages]
    Approval --> Invites[Invitation service]
    Invites --> Acceptance[Recipient decides]
    Acceptance --> Membership[Transactional membership update]
```

Team optimization runs in the API process and uses no AI provider. The workspace and inbox refresh every ten seconds while visible and refresh on focus. A later phase will turn a natural-language goal into a structured draft. Push will use notification records created in the same database transaction as the team update.
