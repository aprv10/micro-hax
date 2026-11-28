from urllib.parse import urlsplit

from ..matching.optimizer import common_slots
from .team_context import load_people, open_roles, owned_project


def github_profile(url):
    try:
        parsed = urlsplit(url)
        if (parsed.scheme in ("http", "https") and parsed.hostname in ("github.com", "www.github.com")
                and parsed.port is None and parsed.username is None and parsed.path.strip("/")):
            return "https://github.com" + parsed.path
    except ValueError:
        pass
    return None


def role_fit(person, role, baseline, project):
    if not role:
        return {"level": 1, "reason": "The original role is closed."}
    primary = role.required or role.preferred
    if not primary:
        return {"level": 1, "reason": "This role has no skill requirements to compare."}

    met = sum(person.skills.get(skill.id, 0) >= skill.minimum for skill in primary)
    preferred = sum(person.skills.get(skill.id, 0) >= skill.minimum for skill in role.preferred)
    shared = baseline & person.slots
    schedule_met = len(shared) >= project["min_overlap"] and set(project["required_slots"]) <= shared
    exceeds = any(person.skills.get(skill.id, 0) > skill.minimum for skill in primary)

    if not any(skill.id in person.skills for skill in (*role.required, *role.preferred)):
        level = 1
    elif met * 2 < len(primary):
        level = 2
    elif met < len(primary) or not schedule_met:
        level = 3
    elif exceeds or (role.required and preferred):
        level = 5
    else:
        level = 4

    kind = "required" if role.required else "preferred"
    parts = [f"{met} of {len(primary)} {kind} skills at the requested level"]
    if role.required and role.preferred:
        parts.append(f"{preferred} of {len(role.preferred)} preferred skills")
    parts.append(f"{2 * len(shared)} shared hours a week")
    if not schedule_met:
        parts.append("required schedule unavailable")
    return {"level": level, "reason": " · ".join(parts)}


def dashboard(db, actor, project_id):
    project = owned_project(db, project_id, actor)
    entries = db.all("""
        SELECT * FROM (
            SELECT 'application' AS kind, a.id, a.applicant_id AS profile_id, p.name,
                   a.role_id, a.role_name AS role, a.message, a.state, a.created
            FROM applications a JOIN profiles p ON p.id=a.applicant_id WHERE a.project_id=?
            UNION ALL
            SELECT 'invitation', i.id, i.profile_id, p.name, i.role_id,
                   COALESCE(i.role_name, r.closed_name, r.name), i.message, i.state, i.created
            FROM invitations i JOIN profiles p ON p.id=i.profile_id
            JOIN project_roles r ON r.id=i.role_id WHERE i.project_id=?
        ) AS records
        ORDER BY CASE WHEN state='pending' THEN 0 ELSE 1 END, created DESC, kind, id
    """, (project_id, project_id))
    if not entries:
        return {"project_title": project["title"], "entries": []}

    confirmed = {member["profile_id"] for member in project["members"]}
    candidates = {entry["profile_id"] for entry in entries}
    people = load_people(db, confirmed | candidates)
    baseline = common_slots(people[profile_id] for profile_id in confirmed)
    roles = {role.id: role for role in open_roles(project, ())}
    github = {}
    for item in db.all("""SELECT profile_id, url FROM portfolio_evidence
                           WHERE profile_id IN (
                               SELECT applicant_id FROM applications WHERE project_id=?
                               UNION SELECT profile_id FROM invitations WHERE project_id=?
                           ) ORDER BY url""", (project_id, project_id)):
        if url := github_profile(item["url"]):
            github.setdefault(item["profile_id"], url)

    for entry in entries:
        candidate = entry["profile_id"]
        entry["github_url"] = github.get(candidate)
        entry["fit"] = role_fit(people[candidate], roles.get(entry["role_id"]), baseline, project)
    return {"project_title": project["title"], "entries": entries}
