# Database

## Current schema

```mermaid
erDiagram
    PROFILES ||--o{ USER_SKILLS : lists
    SKILLS ||--o{ USER_SKILLS : identifies
    PROFILES ||--o{ PORTFOLIO_EVIDENCE : provides
    PROFILES ||--o{ AVAILABILITY : defines
    PROFILES ||--o{ PROJECTS : owns
    PROJECTS ||--o{ PROJECT_AVAILABILITY : requires
    PROJECTS ||--o{ PROJECT_ROLES : opens
    PROJECT_ROLES ||--o{ ROLE_SKILL_REQUIREMENTS : requires
    SKILLS ||--o{ ROLE_SKILL_REQUIREMENTS : identifies
    PROJECTS ||--o{ TEAM_MEMBERS : includes
    PROFILES ||--o{ TEAM_MEMBERS : joins
    PROJECT_ROLES o|--o{ TEAM_MEMBERS : assigns
    PROJECTS ||--o{ INVITATION_PROPOSALS : records
    PROFILES ||--o{ INVITATION_PROPOSALS : prepares
    INVITATION_PROPOSALS ||--o{ INVITATIONS : issues
    PROJECT_ROLES ||--o{ INVITATIONS : offers
    PROFILES ||--o{ INVITATIONS : receives
```

Availability uses two-hour UTC blocks in a repeating week starting Monday. A membership is unique per person and project. The project owner has a membership without an assigned role. Foreign keys keep role assignments within the right project. PostgreSQL migrations enable row-level security for direct access through Supabase. The backend owns its tables and applies its access rules before each operation.

A project can have only one pending or accepted invitation per recipient. Foreign keys link each invitation to its proposal and a role in the same project. The project lock protects capacity when invitations are sent, accepted, declined or cancelled. A repeated approval reads the invitations created for that proposal.

Later migrations will add applications, language usage records, join tokens, device tokens, notifications and delivery records.
