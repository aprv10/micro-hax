import hashlib
import secrets

from fastapi import HTTPException

from .common import fail, stamp, uid
from .membership import add_member, validate_join
from .notifications import notify
from .projects import get_project
from .team_context import owned_project

SELECT = """SELECT id, role_id, role_name AS role, created, expires, revoked, used, used_by, project_id
            FROM team_join_tokens"""


def code_hash(code):
    return hashlib.sha256(code.encode("ascii")).hexdigest()


def status(row):
    if row["used"] is not None:
        return "used"
    if row["revoked"] is not None:
        return "revoked"
    return "expired" if row["expires"] <= stamp() else "active"


def available_role(project, role_id):
    return next((item for item in project["roles"] if item["id"] == role_id), None)


def issue(db, account, project_id, data):
    project = owned_project(db, project_id, account, write=True)
    role = available_role(project, data.role_id)
    if project["state"] != "recruiting" or not role or role["filled"] + role["reserved"] >= role["capacity"]:
        fail(409, "This role has no place available for a QR code.")
    code = secrets.token_urlsafe(32)
    now = stamp()
    grant = uid()
    expires = now + data.minutes * 60
    db.run("""INSERT INTO team_join_tokens(id, token_hash, project_id, role_id, role_name, created, expires)
              VALUES (?, ?, ?, ?, ?, ?, ?)""",
           (grant, code_hash(code), project_id, role["id"], role["name"], now, expires))
    return {"id": grant, "role_id": role["id"], "role": role["name"], "created": now,
            "expires": expires, "state": "active", "code": code}


def grants(db, account, project_id):
    owned_project(db, project_id, account)
    return [{**row, "state": status(row)} for row in db.all(
        SELECT + " WHERE project_id=? ORDER BY created DESC, id LIMIT 40", (project_id,))]


def revoke(db, account, project_id, grant_id):
    owned_project(db, project_id, account, write=True)
    row = db.one(SELECT + " WHERE project_id=? AND id=?", (project_id, grant_id))
    if not row:
        fail(404, "QR code unavailable.")
    if status(row) == "active":
        row["revoked"] = stamp()
        db.run("UPDATE team_join_tokens SET revoked=? WHERE id=?", (row["revoked"], grant_id))
    return {**row, "state": status(row)}


def get_grant(db, code):
    row = db.one(SELECT + " WHERE token_hash=?", (code_hash(code),))
    if not row:
        fail(404, "This is not a valid Formation QR code.")
    return row


def check_status(row, account):
    value = status(row)
    if value == "used" and row["used_by"] == account:
        return True
    if value != "active":
        fail(410, {"used": "This QR code has already been used.", "expired": "This QR code has expired.",
                   "revoked": "The project lead cancelled this QR code."}[value])
    return False


def details(project, role, row, joined, blocked=None):
    return {"project_id": project["id"], "title": project["title"], "description": project["description"],
            "owner_name": project["owner_name"], "role_id": role["id"], "role": role["name"], "skills": role["skills"],
            "expires": row["expires"], "joined": joined, "blocked": blocked}


def preview(db, account, code):
    row = get_grant(db, code)
    joined = check_status(row, account)
    project = get_project(db, account, row["project_id"])
    role = available_role(project, row["role_id"])
    if not role or role["name"] != row["role"]:
        fail(410, "The project lead changed this role. Ask for a new QR code.")
    blocked = None
    if not joined:
        try:
            validate_join(db, project, account, role["id"], lock_profiles=False)
        except HTTPException as exception:
            blocked = exception.detail
    return details(project, role, row, joined, blocked)


def confirm(db, account, data):
    row = get_grant(db, data.code)
    if (row["project_id"], row["role_id"]) != (data.project_id, data.role_id):
        fail(409, "This project or role does not match the QR code. Open the preview again.")
    sql = "SELECT owner_id FROM projects WHERE id=?"
    owner = db.one(sql + (" FOR UPDATE" if db.postgres else ""), (row["project_id"],))
    row = get_grant(db, data.code)
    joined = check_status(row, account)
    project = get_project(db, account, row["project_id"])
    role = available_role(project, row["role_id"])
    if not role or role["name"] != row["role"]:
        fail(410, "The project lead changed this role. Ask for a new QR code.")
    if not joined:
        if not db.one("SELECT onboarded FROM profiles WHERE id=?", (account,))["onboarded"]:
            fail(409, "Finish your profile before joining.")
        now = stamp()
        add_member(db, project, account, role["id"], now)
        db.run("UPDATE team_join_tokens SET used=?, used_by=? WHERE id=?", (now, account, row["id"]))
        db.run("""UPDATE applications SET state=CASE WHEN role_id=? THEN 'accepted' ELSE 'closed' END, decided=?
                  WHERE project_id=? AND applicant_id=? AND state='pending'""",
               (role["id"], now, project["id"], account))
        notify(db, owner["owner_id"], "A teammate joined", "Open Formation to see the updated team.",
               "/projects/" + project["id"])
    return details(project, role, row, True)
