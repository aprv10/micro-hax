from ..matching.optimizer import common_slots, eligible
from .common import fail
from .team_context import load_people, open_roles, pending_invites


def check_schedule(people, project):
    shared = common_slots(people)
    if len(shared) < project["min_overlap"] or not set(project["required_slots"]) <= shared:
        fail(409, "The team no longer shares the required working time.")


def validate_join(db, project, account, role_id, *, reserved_place=False, lock_profiles=True):
    if project["state"] != "recruiting":
        fail(409, "This project is no longer recruiting.")
    members = {row["profile_id"] for row in project["members"]}
    if account in members:
        fail(409, "This student already belongs to the team.")
    pending = pending_invites(db, project["id"])
    reservations = [row for row in pending if row["profile_id"] != account]
    if not reserved_place and len(reservations) != len(pending):
        fail(409, "This student already has an invitation. Respond to it from Inbox.")
    roles = open_roles(project, reservations)
    role = next((role for role in roles if role.id == role_id), None)
    if role is None or role.seats <= 0 or len(members) + len(reservations) >= project["team_size"]:
        fail(409, "This role no longer has an available place.")
    roster = members | {account}
    # A direct application must preserve the places and schedule previously promised by invitations.
    if not reserved_place:
        roster.update(row["profile_id"] for row in reservations)
    people = load_people(db, roster, lock=lock_profiles)
    if not eligible(people[account], role, frozenset(project["required_slots"])):
        fail(409, "The student's skills or availability do not meet the role requirements.")
    check_schedule(people.values(), project)
    return role


def add_member(db, project, account, role_id, now, *, reserved_place=False):
    validate_join(db, project, account, role_id, reserved_place=reserved_place)
    db.run("INSERT INTO team_members VALUES (?, ?, ?, ?)", (project["id"], account, role_id, now))
    joined_role = next(role for role in project["roles"] if role["id"] == role_id)
    if joined_role["capacity"] - joined_role["filled"] == 1:
        db.run("""UPDATE applications SET state='closed', decided=?
                  WHERE role_id=? AND applicant_id<>? AND state='pending'""", (now, role_id, account))
    if sum(role["capacity"] - role["filled"] for role in project["roles"]) == 1:
        db.run("UPDATE projects SET state='ready' WHERE id=?", (project["id"],))
