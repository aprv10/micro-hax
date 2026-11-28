from itertools import zip_longest

from ..matching.optimizer import common_slots, optimize
from .profiles import skill_id
from .team_context import candidate_filter, eligible_ids, load_people, open_roles, owned_project, pending_invites

POOL_LIMIT = 96
PER_ROLE = 24


def role_shortlist(db, project_id, role_id, required, baseline, minimum, excluded):
    predicates, args = candidate_filter(project_id, excluded)
    predicates.append("""NOT EXISTS (
        SELECT 1 FROM role_skill_requirements r WHERE r.role_id=? AND r.mandatory=1
        AND NOT EXISTS (SELECT 1 FROM user_skills u WHERE u.profile_id=p.id
                        AND u.skill_id=r.skill_id AND u.learning=0 AND u.proficiency>=r.minimum))""")
    args.append(role_id)
    for slots, count in ((required, len(required)), (baseline, minimum)):
        if count:
            marks = ",".join("?" for _ in slots)
            predicates.append(f"""(SELECT COUNT(*) FROM availability a
                                  WHERE a.profile_id=p.id AND a.slot IN ({marks})) >= ?""")
            args.extend([*sorted(slots), count])
    condition = " AND ".join(predicates)
    return [row["id"] for row in db.all(
        f"SELECT p.id FROM profiles p WHERE {condition} ORDER BY p.id LIMIT ?", (*args, PER_ROLE)
    )]


def load_match(db, actor, project_id, request):
    project = owned_project(db, project_id, actor)
    pending = pending_invites(db, project_id)
    fixed_ids = {row["profile_id"] for row in [*project["members"], *pending]}
    fixed = list(load_people(db, fixed_ids).values())
    roles = [role for role in open_roles(project, pending) if role.seats > 0] if project["state"] == "recruiting" else []
    required = frozenset(project["required_slots"])
    minimum = max(project["min_overlap"], request.minimum_shared_blocks or 0)
    baseline = common_slots(fixed)
    ids = dict.fromkeys(sorted(eligible_ids(db, project_id, [item.profile_id for item in request.locked])))
    if required <= baseline and len(baseline) >= minimum:
        shortlists = [role_shortlist(db, project_id, role.id, required, baseline, minimum, request.excluded)
                      for role in roles]
        for batch in zip_longest(*shortlists):
            for person_id in batch:
                if person_id is not None and len(ids) < POOL_LIMIT:
                    ids[person_id] = None
    return {
        "fixed": fixed,
        "candidates": list(load_people(db, ids).values()),
        "roles": roles,
        "capacity": max(0, project["team_size"] - len(fixed)),
        "min_overlap": minimum,
        "required_slots": required,
        "locks": tuple((entry.profile_id, entry.role_id) for entry in request.locked),
        "domain": skill_id(project["domain"]),
        "alternatives": request.alternatives,
    }, len(pending)


def suggest_team(args, reserved_count):
    return {
        "candidate_count": len(args["candidates"]),
        "minimum_shared_blocks": args["min_overlap"],
        "reserved_count": reserved_count,
        "options": optimize(**args),
    }
