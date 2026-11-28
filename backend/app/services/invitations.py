import json
from collections import Counter

from ..matching.optimizer import eligible
from .common import fail, stamp, uid
from .membership import add_member, check_schedule
from .notifications import notify
from .projects import get_project
from .team_context import eligible_ids, load_people, open_roles, owned_project, pending_invites

PROPOSAL_LIFETIME = 1800
INVITATION_QUERY = """SELECT i.id, i.project_id, j.title AS project_title, o.name AS owner_name,
                         i.role_id, COALESCE(i.role_name, r.name) AS role, i.profile_id, p.name, i.message, i.state, i.created
                  FROM invitations i
                  JOIN projects j ON j.id=i.project_id
                  JOIN profiles o ON o.id=j.owner_id
                  JOIN project_roles r ON r.id=i.role_id
                  JOIN profiles p ON p.id=i.profile_id"""


def inbox(db, account):
    return db.all(INVITATION_QUERY + """ WHERE i.profile_id=?
                  ORDER BY CASE WHEN i.state='pending' THEN 0 ELSE 1 END, i.created DESC, i.id LIMIT 100""",
                  (account,))


def project_history(db, actor, project_id):
    owned_project(db, project_id, actor)
    return db.all(INVITATION_QUERY + """ WHERE i.project_id=?
                  ORDER BY CASE WHEN i.state='pending' THEN 0 ELSE 1 END, i.created DESC, i.id LIMIT 100""",
                  (project_id,))


def validate_invites(db, project, invitations):
    if project["state"] != "recruiting":
        fail(409, "This project is no longer recruiting.")
    project_id = project["id"]
    pending = pending_invites(db, project_id)
    fixed = {row["profile_id"] for row in [*project["members"], *pending]}
    invite_ids = [entry["profile_id"] for entry in invitations]
    people = load_people(db, [*fixed, *invite_ids], lock=True)
    if eligible_ids(db, project_id, invite_ids) != set(invite_ids):
        fail(409, "A selected student can no longer be invited. Run the match again.")
    if len(fixed) + len(invite_ids) > project["team_size"]:
        fail(409, "There are not enough unreserved places on this team.")
    roles = {role.id: role for role in open_roles(project, pending)}
    counts = Counter(entry["role_id"] for entry in invitations)
    for role_id, count in counts.items():
        if role_id not in roles:
            fail(422, "An invitation must use a role from this project.")
        if count > roles[role_id].seats:
            fail(409, f"There are not enough unreserved places for {roles[role_id].name}.")
    slots = frozenset(project["required_slots"])
    preview = []
    for entry in invitations:
        person = people[entry["profile_id"]]
        role = roles[entry["role_id"]]
        if not eligible(person, role, slots):
            fail(409, f"{person.name} no longer meets the {role.name} requirements.")
        preview.append({**entry, "name": person.name, "role": role.name})
    check_schedule(people.values(), project)
    return preview


def prepare(db, actor, project_id, payload):
    project = owned_project(db, project_id, actor, write=True)
    preview = validate_invites(db, project, [entry.model_dump() for entry in payload.invitations])
    encoded = json.dumps(preview, ensure_ascii=False, sort_keys=True)
    now = stamp()
    existing = db.one("""SELECT id, expires FROM invitation_proposals
                       WHERE project_id=? AND actor_id=? AND payload=? AND expires>? AND executed IS NULL
                       ORDER BY created DESC LIMIT 1""", (project_id, actor, encoded, now))
    if existing:
        return {**existing, "invitations": preview}
    proposal_id = uid()
    expires = now + PROPOSAL_LIFETIME
    db.run("""INSERT INTO invitation_proposals(id, project_id, actor_id, payload, created, expires)
              VALUES (?, ?, ?, ?, ?, ?)""", (proposal_id, project_id, actor, encoded, now, expires))
    return {"id": proposal_id, "expires": expires, "invitations": preview}


def approve(db, actor, proposal_id):
    proposal = db.one("SELECT project_id, actor_id FROM invitation_proposals WHERE id=?", (proposal_id,))
    if not proposal or proposal["actor_id"] != actor:
        fail(404, "Invitation review unavailable.")
    project = owned_project(db, proposal["project_id"], actor, write=True)
    proposal = db.one("SELECT * FROM invitation_proposals WHERE id=?", (proposal_id,))
    if proposal["executed"] is None:
        now = stamp()
        if proposal["expires"] <= now:
            fail(409, "This review expired. Prepare the invitations again.")
        payload = json.loads(proposal["payload"])
        checked = validate_invites(db, project, payload)
        if any(old["role"] != current["role"] for old, current in zip(payload, checked)):
            fail(409, "A role name changed after review. Review the invitations again.")
        for entry in payload:
            db.run("""INSERT INTO invitations(id, project_id, proposal_id, role_id, profile_id, message, state, created, role_name)
                      VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)""",
                   (uid(), project["id"], proposal_id, entry["role_id"], entry["profile_id"], entry["message"], now, entry["role"]))
            notify(db, entry["profile_id"], "New team invitation", "Open Inbox to review the invitation.", "/inbox")
        db.run("UPDATE invitation_proposals SET executed=? WHERE id=?", (now, proposal_id))
    return db.all(INVITATION_QUERY + " WHERE i.proposal_id=? ORDER BY i.id", (proposal_id,))


def current_invite(db, invite_id):
    return db.one(INVITATION_QUERY + " WHERE i.id=?", (invite_id,))


def respond(db, actor, invite_id, decision):
    invite = current_invite(db, invite_id)
    if not invite or invite["profile_id"] != actor:
        fail(404, "Invitation unavailable.")
    sql = "SELECT id FROM projects WHERE id=?"
    db.one(sql + (" FOR UPDATE" if db.postgres else ""), (invite["project_id"],))
    invite = current_invite(db, invite_id)
    target = "accepted" if decision == "accept" else "declined"
    if invite["state"] == target:
        return invite
    if invite["state"] != "pending":
        fail(409, "This invitation has already been decided.")
    now = stamp()
    if target == "accepted":
        project = get_project(db, actor, invite["project_id"])
        add_member(db, project, actor, invite["role_id"], now, reserved_place=True)
    db.run("UPDATE invitations SET state=?, decided=? WHERE id=?", (target, now, invite_id))
    project_id = invite["project_id"]
    owner = db.one("SELECT owner_id FROM projects WHERE id=?", (project_id,))
    notify(db, owner["owner_id"], "Invitation answered", "Open the workspace to see the response.", "/projects/" + project_id)
    return current_invite(db, invite_id)


def cancel(db, actor, invite_id):
    invite = current_invite(db, invite_id)
    if not invite:
        fail(404, "Invitation unavailable.")
    owned_project(db, invite["project_id"], actor, write=True)
    invite = current_invite(db, invite_id)
    if invite["state"] == "cancelled":
        return invite
    if invite["state"] != "pending":
        fail(409, "Only a pending invitation can be cancelled.")
    db.run("UPDATE invitations SET state='cancelled', decided=? WHERE id=?", (stamp(), invite_id))
    return current_invite(db, invite_id)
