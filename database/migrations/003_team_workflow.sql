CREATE TABLE IF NOT EXISTS invitation_proposals (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL REFERENCES profiles(id),
  payload TEXT NOT NULL,
  created BIGINT NOT NULL,
  expires BIGINT NOT NULL CHECK (expires > created),
  executed BIGINT,
  UNIQUE (id, project_id)
);
CREATE INDEX IF NOT EXISTS proposals_project_actor ON invitation_proposals(project_id, actor_id, expires);
CREATE TABLE IF NOT EXISTS invitations (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  proposal_id TEXT NOT NULL,
  role_id TEXT NOT NULL,
  profile_id TEXT NOT NULL REFERENCES profiles(id),
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 1200),
  state TEXT NOT NULL CHECK (state IN ('pending', 'accepted', 'declined', 'cancelled')),
  created BIGINT NOT NULL,
  decided BIGINT,
  CHECK ((state = 'pending' AND decided IS NULL) OR (state <> 'pending' AND decided IS NOT NULL)),
  FOREIGN KEY (proposal_id, project_id) REFERENCES invitation_proposals(id, project_id) ON DELETE CASCADE,
  FOREIGN KEY (role_id, project_id) REFERENCES project_roles(id, project_id),
  UNIQUE (proposal_id, profile_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS invitation_active_recipient
  ON invitations(project_id, profile_id) WHERE state IN ('pending', 'accepted');
CREATE INDEX IF NOT EXISTS invitation_inbox ON invitations(profile_id, created DESC);
CREATE INDEX IF NOT EXISTS invitation_project_state ON invitations(project_id, state, role_id);
CREATE INDEX IF NOT EXISTS profiles_matching ON profiles(discoverable, onboarded, id);
