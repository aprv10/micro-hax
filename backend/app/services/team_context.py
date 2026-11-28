from collections import Counter

from ..matching.optimizer import Candidate, Role, SkillTarget
from .common import fail
from .profiles import skill_id
from .projects import get_project


def owned_project(db, project_id, actor, write=False):
    sql = "SELECT owner_id FROM projects WHERE id=?"
    row = db.one(sql + (" FOR UPDATE" if write and db.postgres else ""), (project_id,))
    if row is None:
        fail(404, "Project unavailable.")
    if row["owner_id"] != actor:
        fail(403, "Only the project owner can do this.")
    return get_project(db, actor, project_id)


def pending_invites(db, project_id):
    return db.all("SELECT profile_id, role_id FROM invitations WHERE project_id=? AND state='pending'", (project_id,))


def open_roles(project, pending):
    reserved = Counter(invite["role_id"] for invite in pending)
    roles = []
    for role in project["roles"]:
        targets = [(item["mandatory"], SkillTarget(skill_id(item["name"]), item["name"], item["minimum"]))
                   for item in role["skills"]]
        roles.append(Role(role["id"], role["name"], role["capacity"] - role["filled"] - reserved[role["id"]],
                          tuple(target for mandatory, target in targets if mandatory),
                          tuple(target for mandatory, target in targets if not mandatory)))
    return roles


def load_people(db, ids, lock=False):
    ids = tuple(sorted(set(ids)))
    if not ids:
        return {}
    marks = ",".join("?" for _ in ids)
    lock_clause = " FOR SHARE" if lock and db.postgres else ""
    rows = db.all(f"""SELECT id, name, interests FROM profiles
                   WHERE id IN ({marks}) ORDER BY id{lock_clause}""", ids)
    skills = {row["id"]: {} for row in rows}
    slots = {row["id"]: set() for row in rows}
    for row in db.all(f"""SELECT profile_id, skill_id, proficiency FROM user_skills
                       WHERE learning=0 AND profile_id IN ({marks})""", ids):
        skills[row["profile_id"]][row["skill_id"]] = row["proficiency"]
    for row in db.all(f"SELECT profile_id, slot FROM availability WHERE profile_id IN ({marks})", ids):
        slots[row["profile_id"]].add(row["slot"])
    return {row["id"]: Candidate(
        row["id"], row["name"], skills[row["id"]], frozenset(slots[row["id"]]),
        frozenset(skill_id(item) for item in row["interests"].split(",") if item.strip())
    ) for row in rows}


def candidate_filter(project_id, excluded=()):
    predicates = [
        "p.discoverable=1", "p.onboarded=1",
        "NOT EXISTS (SELECT 1 FROM team_members m WHERE m.project_id=? AND m.profile_id=p.id)",
        """NOT EXISTS (SELECT 1 FROM invitations i WHERE i.project_id=? AND i.profile_id=p.id
                       AND i.state IN ('pending', 'accepted', 'declined'))""",
        """NOT EXISTS (SELECT 1 FROM applications a WHERE a.project_id=? AND a.applicant_id=p.id
                       AND a.state='pending')""",
    ]
    args = [project_id, project_id, project_id]
    if excluded:
        marks = ",".join("?" for _ in excluded)
        predicates.append(f"p.id NOT IN ({marks})")
        args.extend(excluded)
    return predicates, args


def eligible_ids(db, project_id, ids):
    if not ids:
        return set()
    predicates, args = candidate_filter(project_id)
    marks = ",".join("?" for _ in ids)
    predicates.append(f"p.id IN ({marks})")
    args.extend(ids)
    condition = " AND ".join(predicates)
    return {row["id"] for row in db.all(f"SELECT p.id FROM profiles p WHERE {condition}", args)}
