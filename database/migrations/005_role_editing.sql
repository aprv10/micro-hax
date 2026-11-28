ALTER TABLE projects ADD COLUMN roles_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE project_roles ADD COLUMN closed_name TEXT;
ALTER TABLE invitations ADD COLUMN role_name TEXT;
UPDATE invitations SET role_name=(SELECT name FROM project_roles WHERE id=invitations.role_id);
