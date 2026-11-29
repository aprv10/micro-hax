# Application architecture

## Current application

```mermaid
flowchart LR
    Browser[Web browser] --> Client[React client]
    Android[Capacitor Android project] --> Client
    Client --> API[FastAPI]
    API --> Auth[Supabase token verification or local demo sign-in]
    API --> Services[Profile, discovery, project and team services]
    API --> Matching[OR-Tools team matcher]
    API --> Ideas[Saved idea conversations]
    Ideas --> Groq[Groq API]
    Ideas --> Services
    Ideas --> DB
    Android --> Device[Scanner, speech, biometrics and encrypted storage]
    DB --> Delivery[Optional push delivery worker]
    Delivery --> Firebase[Firebase Cloud Messaging]
    Firebase --> Android
    Services --> DB[(SQLite locally, PostgreSQL when configured)]
```

FastAPI, profiles and projects run as one application. The API checks the identity on each protected request. After sign-in, Home starts loading its project lists while the profile loads. The saved ideas list loads when opened. Creating a project stores its roles, skill requirements and owner membership in one transaction. The web path has local verification. See the [README](../README.md) for hosted and Android verification status.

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

Team optimization runs in the API process. For an idea reply, Groq provides feedback and search terms. Formation finds real projects with open roles and saves the reply to the student's account. The student can request a short summary or a draft for the existing project editor. Project creation and team decisions require separate actions and run through the normal application services. The workspace and inbox refresh every ten seconds while visible and on focus. Push uses notification records created in the same transaction as the team update. See the [device decision](decisions/0005-qr-and-device-features.md) for setup and verification limits.
