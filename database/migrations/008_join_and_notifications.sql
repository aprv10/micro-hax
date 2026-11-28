CREATE TABLE team_join_tokens (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL,
  role_name TEXT NOT NULL,
  created BIGINT NOT NULL,
  expires BIGINT NOT NULL,
  revoked BIGINT,
  used BIGINT,
  used_by TEXT REFERENCES profiles(id),
  CHECK (expires > created),
  CHECK ((used IS NULL AND used_by IS NULL) OR (used IS NOT NULL AND used_by IS NOT NULL)),
  FOREIGN KEY (role_id, project_id) REFERENCES project_roles(id, project_id)
);
CREATE INDEX project_join_tokens ON team_join_tokens(project_id, created DESC);
CREATE TABLE device_tokens (
  token TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  updated BIGINT NOT NULL
);
CREATE INDEX devices_profile ON device_tokens(profile_id);
CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  path TEXT NOT NULL,
  created BIGINT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  retry_at BIGINT NOT NULL DEFAULT 0,
  sent BIGINT
);
CREATE INDEX notifications_profile ON notifications(profile_id, created DESC);
CREATE INDEX notifications_pending ON notifications(retry_at, created) WHERE sent IS NULL;
