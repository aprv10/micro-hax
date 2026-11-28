from .profiles import skill_id
from .projects import hydrate_projects
from .team_context import load_people


def prefix(text):
    return "%" + text.lower().replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%"


SHARED_PROJECT = """(SELECT COUNT(*) FROM availability own
  WHERE own.profile_id=? AND NOT EXISTS (
      SELECT 1 FROM team_members m WHERE m.project_id=p.id
        AND NOT EXISTS (SELECT 1 FROM availability a WHERE a.profile_id=m.profile_id AND a.slot=own.slot)
  ) AND NOT EXISTS (
      SELECT 1 FROM invitations i WHERE i.project_id=p.id AND i.state='pending'
        AND NOT EXISTS (SELECT 1 FROM availability a WHERE a.profile_id=i.profile_id AND a.slot=own.slot)
  ))"""
OPEN_ROLE = """r.closed_name IS NULL AND r.capacity >
  (SELECT COUNT(*) FROM team_members m WHERE m.project_id=p.id AND m.role_id=r.id) +
  (SELECT COUNT(*) FROM invitations i WHERE i.project_id=p.id AND i.role_id=r.id AND i.state='pending')"""


def qualifying_roles(person, project):
    return [
        role["name"] for role in project["roles"] if role["filled"] + role["reserved"] < role["capacity"]
        and any(skill["mandatory"] for skill in role["skills"])
        and all(person.skills.get(skill_id(skill["name"]), 0) >= skill["minimum"]
                for skill in role["skills"] if skill["mandatory"])
    ]


def projects(db, actor, search):
    predicates = ["p.state='recruiting'",
                  "NOT EXISTS (SELECT 1 FROM team_members m WHERE m.project_id=p.id AND m.profile_id=?)"]
    args = [actor]
    role_filter = OPEN_ROLE
    if search.skill:
        role_filter += """ AND EXISTS (SELECT 1 FROM role_skill_requirements s
                                       WHERE s.role_id=r.id AND s.skill_id=?)"""
        args.append(skill_id(search.skill))
    predicates.append(f"EXISTS (SELECT 1 FROM project_roles r WHERE r.project_id=p.id AND {role_filter})")
    if search.q:
        pattern = prefix(search.q)
        predicates.append("""(LOWER(p.title) LIKE ? ESCAPE '!' OR LOWER(p.description) LIKE ? ESCAPE '!'
                           OR LOWER(p.domain) LIKE ? ESCAPE '!')""")
        args.extend([pattern, pattern, pattern])
    order = {
        "name": "LOWER(title), id",
        "availability": "shared_blocks DESC, created DESC, id",
        "recent": "created DESC, id",
        "relevant": "shared_blocks DESC, created DESC, id",
    }[search.sort]
    condition = " AND ".join(predicates)
    rows = db.all(f"""SELECT * FROM (
                     SELECT p.*, o.name AS owner_name, {SHARED_PROJECT} AS shared_blocks
                     FROM projects p JOIN profiles o ON o.id=p.owner_id WHERE {condition}
                   ) AS found WHERE shared_blocks>=?
                     ORDER BY {order} LIMIT ? OFFSET ?""",
                  [actor, *args, search.shared_blocks, search.limit + 1, (search.page - 1) * search.limit])
    person = load_people(db, [actor])[actor]
    results = hydrate_projects(db, rows[:search.limit])
    for result in results:
        result["qualifying_roles"] = qualifying_roles(person, result)
    return {"items": results, "has_more": len(rows) > search.limit}


def people(db, actor, search):
    predicates = ["p.id<>?", "p.discoverable=1", "p.onboarded=1"]
    args = [actor]
    if search.q:
        pattern = prefix(search.q)
        predicates.append("""(LOWER(p.name) LIKE ? ESCAPE '!' OR LOWER(p.bio) LIKE ? ESCAPE '!'
                           OR LOWER(p.interests) LIKE ? ESCAPE '!')""")
        args.extend([pattern, pattern, pattern])
    if search.skill:
        predicates.append("""EXISTS (SELECT 1 FROM user_skills u WHERE u.profile_id=p.id AND u.skill_id=?
                           AND u.learning=0 AND u.proficiency>=?)""")
        args.extend([skill_id(search.skill), search.proficiency])
    order = "LOWER(name), id" if search.sort in ("name", "recent") else "shared_blocks DESC, LOWER(name), id"
    condition = " AND ".join(predicates)
    rows = db.all(f"""SELECT * FROM (
                    SELECT p.id, p.name, p.bio, p.interests,
                      (SELECT COUNT(*) FROM availability a JOIN availability own ON own.slot=a.slot
                       WHERE a.profile_id=p.id AND own.profile_id=?) AS shared_blocks
                    FROM profiles p WHERE {condition}
                  ) AS found WHERE shared_blocks>=? ORDER BY {order} LIMIT ? OFFSET ?""",
                  [actor, *args, search.shared_blocks, search.limit + 1, (search.page - 1) * search.limit])
    available = rows[:search.limit]
    by_id = {row["id"]: {**row, "skills": []} for row in available}
    if by_id:
        marks = ",".join("?" for _ in by_id)
        skills = db.all(f"""SELECT u.profile_id, s.label AS name, u.proficiency, u.learning
                            FROM user_skills u JOIN skills s ON s.id=u.skill_id
                            WHERE u.profile_id IN ({marks}) ORDER BY u.learning, s.label""", list(by_id))
        for skill in skills:
            by_id[skill.pop("profile_id")]["skills"].append(skill)
    return {"items": list(by_id.values()), "has_more": len(rows) > search.limit}
