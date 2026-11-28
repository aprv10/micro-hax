from .common import fail, stamp, uid
from .membership import add_member, validate_join
from .notifications import notify
from .projects import get_project
from .team_context import owned_project

QUERY = """SELECT a.id, a.project_id, p.title AS project_title, owner.name AS owner_name,
                   a.applicant_id, student.name AS applicant_name, a.role_id, a.role_name AS role,
                   a.message, a.state, a.created, p.owner_id
            FROM applications a JOIN projects p ON p.id=a.project_id
            JOIN profiles owner ON owner.id=p.owner_id JOIN profiles student ON student.id=a.applicant_id"""


def for_viewer(row, account):
    return {**row, "direction": "sent" if row["applicant_id"] == account else "received"}


def list_for_account(db, account):
    rows = db.all(QUERY + """ WHERE a.applicant_id=? OR p.owner_id=?
                             ORDER BY CASE WHEN a.state='pending' THEN 0 ELSE 1 END,
                                      a.created DESC, a.id LIMIT 100""", (account, account))
    return [for_viewer(row, account) for row in rows]


def lock_project(db, project_id):
    return db.one("SELECT owner_id FROM projects WHERE id=?" + (" FOR UPDATE" if db.postgres else ""), (project_id,))


def apply(db, account, project_id, data):
    owner = lock_project(db, project_id)
    if not owner:
        fail(404, "Project unavailable.")
    if owner["owner_id"] == account:
        fail(403, "You already lead this project.")
    if not db.one("SELECT onboarded FROM profiles WHERE id=?", (account,))["onboarded"]:
        fail(409, "Finish your profile before applying.")
    current = db.one(QUERY + """ WHERE a.project_id=? AND a.applicant_id=?
                                AND a.state IN ('pending','accepted')""", (project_id, account))
    if current:
        if current["state"] == "pending" and current["role_id"] == data.role_id and current["message"] == data.message:
            return for_viewer(current, account)
        fail(409, "You already have an application for this project.")
    project = get_project(db, account, project_id)
    role = validate_join(db, project, account, data.role_id)
    application_id = uid()
    db.run("""INSERT INTO applications(id, project_id, role_id, applicant_id, role_name, message, state, created)
              VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)""",
           (application_id, project_id, role.id, account, role.name, data.message, stamp()))
    notify(db, owner["owner_id"], "New role application", "Open Inbox to review the application.", "/inbox?view=applications")
    return for_viewer(db.one(QUERY + " WHERE a.id=?", (application_id,)), account)


def update(db, account, application_id, action):
    current = db.one(QUERY + " WHERE a.id=?", (application_id,))
    if not current or (current["applicant_id"] if action == "withdraw" else current["owner_id"]) != account:
        fail(404, "Application unavailable.")
    project_id = current["project_id"]
    if action == "withdraw":
        lock_project(db, project_id)
        project = None
    else:
        project = owned_project(db, project_id, account, write=True)
    current = db.one(QUERY + " WHERE a.id=?", (application_id,))
    target = {"accept": "accepted", "decline": "declined", "withdraw": "withdrawn"}[action]
    if current["state"] == target:
        return for_viewer(current, account)
    if current["state"] != "pending":
        fail(409, "This application already has a decision.")
    now = stamp()
    if target == "accepted":
        add_member(db, project, current["applicant_id"], current["role_id"], now)
    db.run("UPDATE applications SET state=?, decided=? WHERE id=?", (target, now, application_id))
    if target != "withdrawn":
        notify(db, current["applicant_id"], "Application decision", "Open Inbox to see the response.", "/inbox?view=applications")
    return for_viewer(db.one(QUERY + " WHERE a.id=?", (application_id,)), account)
