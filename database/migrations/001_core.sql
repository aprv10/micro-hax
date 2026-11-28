CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  interests TEXT NOT NULL DEFAULT '',
  preferences TEXT NOT NULL DEFAULT '',
  discoverable INTEGER NOT NULL DEFAULT 1 CHECK (discoverable IN (0, 1)),
  onboarded INTEGER NOT NULL DEFAULT 0 CHECK (onboarded IN (0, 1))
);
CREATE TABLE IF NOT EXISTS skills (id TEXT PRIMARY KEY, label TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS user_skills (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL REFERENCES skills(id),
  proficiency INTEGER NOT NULL CHECK (proficiency BETWEEN 1 AND 5),
  learning INTEGER NOT NULL CHECK (learning IN (0, 1)),
  PRIMARY KEY (profile_id, skill_id, learning)
);
CREATE INDEX IF NOT EXISTS candidate_skills ON user_skills(skill_id, learning, proficiency, profile_id);
CREATE TABLE IF NOT EXISTS portfolio_evidence (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  PRIMARY KEY (profile_id, url)
);
CREATE TABLE IF NOT EXISTS availability (
  profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 83),
  PRIMARY KEY (profile_id, slot)
);
CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES profiles(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  domain TEXT NOT NULL,
  team_size INTEGER NOT NULL CHECK (team_size BETWEEN 2 AND 12),
  min_overlap INTEGER NOT NULL CHECK (min_overlap BETWEEN 0 AND 84),
  deadline TEXT,
  state TEXT NOT NULL CHECK (state IN ('draft','recruiting','ready','completed')),
  created BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS project_discovery ON projects(state, created);
CREATE INDEX IF NOT EXISTS project_owner ON projects(owner_id);
CREATE TABLE IF NOT EXISTS project_availability (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL CHECK (slot BETWEEN 0 AND 83),
  PRIMARY KEY (project_id, slot)
);
CREATE TABLE IF NOT EXISTS project_roles (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity BETWEEN 1 AND 11),
  UNIQUE (id, project_id),
  UNIQUE (project_id, name)
);
CREATE TABLE IF NOT EXISTS role_skill_requirements (
  role_id TEXT NOT NULL REFERENCES project_roles(id) ON DELETE CASCADE,
  skill_id TEXT NOT NULL REFERENCES skills(id),
  minimum INTEGER NOT NULL CHECK (minimum BETWEEN 1 AND 5),
  mandatory INTEGER NOT NULL CHECK (mandatory IN (0,1)),
  PRIMARY KEY (role_id, skill_id)
);
CREATE TABLE IF NOT EXISTS team_members (
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  profile_id TEXT NOT NULL REFERENCES profiles(id),
  role_id TEXT,
  joined BIGINT NOT NULL,
  PRIMARY KEY (project_id, profile_id),
  FOREIGN KEY (role_id, project_id) REFERENCES project_roles(id, project_id)
);
CREATE INDEX IF NOT EXISTS membership_profile ON team_members(profile_id, project_id);
CREATE INDEX IF NOT EXISTS membership_role ON team_members(project_id, role_id);
