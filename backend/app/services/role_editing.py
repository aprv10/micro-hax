from ..schemas import RolesUpdate
from .common import fail, stamp, uid
from .projects import get_project, write_role
from .team_context import owned_project


def requirement_keys(skills):
    return {(" ".join(item["name"].casefold().split()), item["minimum"], item["mandatory"]) for item in skills}


def update_roles(db, account, project_id, update: RolesUpdate):
    project = owned_project(db, project_id, account, write=True)
    if project["state"] == "completed":
        fail(409, "A completed project cannot change its roles.")
    if update.version != project["roles_version"]:
        fail(409, "The roles were changed in another window. Refresh and open the editor again.")
    if update.team_size < project["member_count"]:
        fail(409, "The team limit must include everyone who has already joined.")
    current = {role["id"]: role for role in project["roles"]}
    changed = {role.id: role for role in update.roles if role.id is not None}
    if not set(changed) <= current.keys():
        fail(422, "Every existing role must belong to this project and be open for editing.")

    for role_id, old in current.items():
        entry = changed.get(role_id)
        occupied = old["filled"] + old["reserved"]
        if occupied and (not entry or entry.capacity < occupied):
            fail(409, f"{old['name']} has a member or pending invitation. Keep enough places for them.")
        if occupied and (entry.name != old["name"] or requirement_keys(
            [item.model_dump() for item in entry.skills]
        ) != requirement_keys(old["skills"])):
            fail(409, f"{old['name']} has a member or pending invitation. Its name and skills are fixed.")
        if not entry:
            db.run("UPDATE project_roles SET closed_name=name, name=? WHERE id=?", ("~closed-" + uid(), role_id))
        elif entry.name != old["name"]:
            # Free names first so roles can exchange titles in one edit.
            db.run("UPDATE project_roles SET name=? WHERE id=?", ("~edit-" + uid(), role_id))
        if not entry or entry.name != old["name"] or entry.capacity == old["filled"]:
            db.run("UPDATE applications SET state='closed', decided=? WHERE role_id=? AND state='pending'",
                   (stamp(), role_id))
            db.run("UPDATE team_join_tokens SET revoked=? WHERE role_id=? AND used IS NULL AND revoked IS NULL",
                   (stamp(), role_id))

    for role in update.roles:
        write_role(db, project_id, role, role.id)

    seats = sum(role.capacity for role in update.roles)
    filled = sum(role["filled"] for role in current.values())
    state = "draft" if not seats else "ready" if filled == seats else "recruiting"
    db.run("UPDATE projects SET team_size=?, state=?, roles_version=roles_version+1 WHERE id=?",
           (update.team_size, state, project_id))
    return get_project(db, account, project_id)
