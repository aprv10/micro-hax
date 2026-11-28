CREATE TABLE applications (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL,
  applicant_id TEXT NOT NULL REFERENCES profiles(id),
  role_name TEXT NOT NULL,
  message TEXT NOT NULL CHECK (length(message) BETWEEN 1 AND 1200),
  state TEXT NOT NULL CHECK (state IN ('pending','accepted','declined','withdrawn','closed')),
  created BIGINT NOT NULL,
  decided BIGINT,
  CHECK ((state='pending' AND decided IS NULL) OR (state<>'pending' AND decided IS NOT NULL)),
  FOREIGN KEY (role_id, project_id) REFERENCES project_roles(id, project_id)
);
CREATE UNIQUE INDEX application_active ON applications(project_id, applicant_id)
  WHERE state IN ('pending','accepted');
CREATE INDEX applications_applicant ON applications(applicant_id, created DESC);
CREATE INDEX applications_project ON applications(project_id, state, created DESC);
CREATE TABLE ai_draft_runs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  model TEXT NOT NULL,
  prompt_hash TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('running','generated','limited','unavailable','invalid')),
  started BIGINT NOT NULL,
  result TEXT,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX draft_cache ON ai_draft_runs(actor_id, model, prompt_hash, started DESC);
CREATE INDEX draft_daily_budget ON ai_draft_runs(started, actor_id);
