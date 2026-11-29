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
    PROJECT_ROLES ||--o{ APPLICATIONS : receives
    PROFILES ||--o{ APPLICATIONS : submits
    PROFILES ||--o{ AI_DRAFT_RUNS : requests
    PROFILES ||--o{ IDEA_CONVERSATIONS : saves
    IDEA_CONVERSATIONS ||--o{ IDEA_TURNS : contains
    PROJECT_ROLES ||--o{ TEAM_JOIN_TOKENS : offers
    PROFILES o|--o{ TEAM_JOIN_TOKENS : redeems
    PROFILES ||--o{ DEVICE_TOKENS : registers
    PROFILES ||--o{ NOTIFICATIONS : receives
```

Availability uses two-hour UTC blocks in a repeating week starting Monday. The client shows those blocks as weekly start and end times in the student's local time zone. A membership is unique per person and project. The project owner has a membership without an assigned role. Foreign keys keep role assignments within the right project. PostgreSQL migrations enable row-level security for direct access through Supabase. The backend owns its tables and applies its access rules before each operation.

A project can have only one pending or accepted invitation per recipient. Foreign keys link each invitation to its proposal and a role in the same project. The project lock protects capacity when invitations are sent, accepted, declined or cancelled. A repeated approval reads the invitations created for that proposal.

Applications and QR joins share the membership transaction with invitations. QR records store hashes, expiry, revocation and use. The draft run table records input hashes, output, quota usage and provider status. Notifications are written as part of the corresponding team change. A delivery worker can send them through Firebase and record retries without changing the Inbox history.

Idea conversations are private to their account. Each saved turn has a position and a unique request ID so retries can return the saved reply. A short reservation prevents concurrent sends from claiming the same position. Deleting an idea clears its title and turns, including generated drafts, and keeps its ID so a delayed retry cannot recreate it. The provider usage table keeps attempt and token counts for idea turns. Their content is stored only with the conversation.
