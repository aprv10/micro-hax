from ..matching.optimizer import common_slots
from .common import fail
from .projects import get_project
from .team_context import load_people


def team_plan(db, account, project_id):
    project = get_project(db, account, project_id)
    members = project["members"]
    if not any(member["profile_id"] == account for member in members):
        fail(403, "Only confirmed teammates can see this plan.")
    names = {role["id"]: role["name"] for role in project["roles"]}
    roster = load_people(db, [member["profile_id"] for member in members])
    return {
        "responsibilities": [{"person": member["name"], "role": names.get(member["role_id"], "Project lead")}
                             for member in members],
        "shared_slots": sorted(common_slots(roster.values())),
        "milestones": [
            f"Agree on the first usable version of {project['title']}.",
            "Build it and let another teammate try it.",
            "Fix the main problems and rehearse the demo." if not project["deadline"]
            else f"Fix the main problems and rehearse the demo before {project['deadline']}.",
        ],
    }
