from .common import fail, stamp, uid
from .profiles import ensure_skill


def create_project(db, owner, data):
    project_id = uid()
    db.run("""INSERT INTO projects
           (id, owner_id, title, description, domain, team_size, min_overlap, deadline, state, created)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
           (project_id, owner, data.title, data.description, data.domain, data.team_size, data.min_overlap,
            data.deadline.isoformat() if data.deadline else None, "recruiting", stamp()))
    db.run("INSERT INTO team_members VALUES (?, ?, NULL, ?)", (project_id, owner, stamp()))
    for slot in sorted(set(data.required_slots)):
        db.run("INSERT INTO project_availability VALUES (?, ?)", (project_id, slot))
    for role in data.roles:
        write_role(db, project_id, role)
    return get_project(db, owner, project_id)


def write_role(db, project_id, role, role_id=None):
    if role_id is None:
        role_id = uid()
        db.run("INSERT INTO project_roles(id, project_id, name, capacity) VALUES (?, ?, ?, ?)",
               (role_id, project_id, role.name, role.capacity))
    else:
        db.run("UPDATE project_roles SET name=?, capacity=? WHERE id=?", (role.name, role.capacity, role_id))
        db.run("DELETE FROM role_skill_requirements WHERE role_id=?", (role_id,))
    for skill in role.skills:
        db.run("INSERT INTO role_skill_requirements VALUES (?, ?, ?, ?)",
               (role_id, ensure_skill(db, skill.name), skill.minimum, int(skill.mandatory)))


def list_projects(db, actor, mine=False):
    member = "EXISTS (SELECT 1 FROM team_members m WHERE m.project_id=p.id AND m.profile_id=?)"
    visibility = member if mine else f"(p.state='recruiting' AND NOT {member})"
    rows = db.all(f"""SELECT p.*, o.name AS owner_name FROM projects p JOIN profiles o ON o.id=p.owner_id
                   WHERE {visibility} ORDER BY p.created DESC, p.title, p.id LIMIT 60""", (actor,))
    return hydrate_projects(db, rows)


def get_project(db, actor, project_id):
    row = db.one("""SELECT p.*, o.name AS owner_name FROM projects p JOIN profiles o ON o.id=p.owner_id
                 WHERE p.id=? AND (p.state='recruiting' OR EXISTS
                  (SELECT 1 FROM team_members m WHERE m.project_id=p.id AND m.profile_id=?))""",
                 (project_id, actor))
    if not row:
        fail(404, "Project unavailable.")
    project = hydrate_projects(db, [row])[0]
    project["members"] = db.all("""SELECT m.profile_id, p.name, m.role_id FROM team_members m
                                   JOIN profiles p ON p.id=m.profile_id WHERE m.project_id=?
                                   ORDER BY m.joined, p.name""", (project_id,))
    return project


def hydrate_projects(db, rows):
    if not rows:
        return []
    project_ids = [row["id"] for row in rows]
    placeholders = ",".join("?" for _ in project_ids)
    by_id = {row["id"]: {**row, "roles": [], "member_count": 0, "required_slots": []}
             for row in rows}
    for row in db.all(f"""SELECT project_id, slot FROM project_availability
                          WHERE project_id IN ({placeholders}) ORDER BY slot""", project_ids):
        by_id[row["project_id"]]["required_slots"].append(row["slot"])
    for row in db.all(f"""SELECT project_id, COUNT(*) AS count FROM team_members
                       WHERE project_id IN ({placeholders}) GROUP BY project_id""", project_ids):
        by_id[row["project_id"]]["member_count"] = row["count"]
    roles = db.all(f"""SELECT r.*,
                   (SELECT COUNT(*) FROM team_members m WHERE m.role_id=r.id) AS filled,
                   (SELECT COUNT(*) FROM invitations i WHERE i.project_id=r.project_id
                    AND i.role_id=r.id AND i.state='pending') AS reserved
                   FROM project_roles r WHERE r.project_id IN ({placeholders}) AND r.closed_name IS NULL
                   ORDER BY r.name, r.id""", project_ids)
    role_map = {}
    for role in roles:
        hydrated = {**role, "skills": []}
        by_id[role["project_id"]]["roles"].append(hydrated)
        role_map[role["id"]] = hydrated
    for row in db.all(f"""SELECT x.role_id, s.label AS name, x.minimum, x.mandatory
                        FROM role_skill_requirements x JOIN skills s ON x.skill_id=s.id
                        JOIN project_roles r ON r.id=x.role_id
                        WHERE r.project_id IN ({placeholders}) AND r.closed_name IS NULL ORDER BY s.label""", project_ids):
        role_id = row.pop("role_id")
        row["mandatory"] = bool(row["mandatory"])
        role_map[role_id]["skills"].append(row)
    return list(by_id.values())
