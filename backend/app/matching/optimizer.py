from collections import Counter
from dataclasses import dataclass
from time import monotonic

from ortools.sat.python import cp_model

WEEK = frozenset(range(84))


@dataclass(frozen=True)
class Candidate:
    id: str
    name: str
    skills: dict[str, int]
    slots: frozenset[int]
    interests: frozenset[str] = frozenset()


@dataclass(frozen=True)
class SkillTarget:
    id: str
    label: str
    minimum: int


@dataclass(frozen=True)
class Role:
    id: str
    name: str
    seats: int
    required: tuple[SkillTarget, ...] = ()
    preferred: tuple[SkillTarget, ...] = ()


def common_slots(team):
    intersection = WEEK
    for person in team:
        intersection = intersection & person.slots
    return intersection


def eligible(person, role, required_slots):
    return required_slots <= person.slots and all(
        person.skills.get(target.id, 0) >= target.minimum for target in role.required
    )


def explain(person, role, domain):
    required = [{"name": target.label, "minimum": target.minimum, "proficiency": person.skills[target.id]}
                for target in role.required]
    preferred = [target.label for target in role.preferred if person.skills.get(target.id, 0) >= target.minimum]
    shared_interest = domain in person.interests
    points = 3 * sum(skill["proficiency"] for skill in required) + 8 * len(preferred) + 7 * shared_interest
    return {
        "profile_id": person.id, "name": person.name, "role_id": role.id, "role": role.name,
        "required": required, "preferred": preferred, "shared_interest": shared_interest, "points": points,
    }


def optimize(candidates, roles, *, fixed=(), capacity, min_overlap, required_slots=frozenset(),
             locks=(), domain="", alternatives=1, max_seconds=1.2):
    deadline = monotonic() + max_seconds
    fixed = tuple(fixed)
    fixed_ids = {person.id for person in fixed}
    people = {person.id: person for person in candidates if person.id not in fixed_ids}
    roles = sorted((role for role in roles if role.seats > 0), key=lambda role: (role.name, role.id))
    model = cp_model.CpModel()
    choices = {}
    explanations = {}
    assigned = {}
    for person in sorted(people.values(), key=lambda person: person.id):
        for role in roles:
            if eligible(person, role, required_slots):
                key = (person.id, role.id)
                choices[key] = model.new_bool_var(f"{person.id}:{role.id}")
                explanations[key] = explain(person, role, domain)
        options = [choices[(person.id, role.id)] for role in roles if (person.id, role.id) in choices]
        if options:
            assigned[person.id] = model.new_bool_var(f"selected:{person.id}")
            model.add(sum(options) == assigned[person.id])

    baseline = common_slots(fixed)
    total_seats = sum(role.seats for role in roles)

    def result(pairs, status, reason=None):
        counts = Counter(role_id for _, role_id in pairs)
        selected = fixed + tuple(people[person_id] for person_id, _ in pairs)
        slots = sorted(common_slots(selected)) if selected else []
        entries = [explanations[pair] for pair in pairs]
        unfilled = [{"role": role.name, "count": role.seats - counts[role.id]}
                    for role in roles if counts[role.id] < role.seats]
        return {
            "status": status, "complete": not unfilled and status in ("optimal", "feasible"),
            "assignments": entries, "shared_slots": slots, "unfilled": unfilled, "reason": reason,
            "preference_points": sum(entry["points"] for entry in entries) + 2 * len(slots),
        }

    if not required_slots <= baseline or len(baseline) < min_overlap:
        return [result([], "infeasible", "The current members and pending invitees do not share the required time.")]
    if any(key not in choices for key in locks):
        return [result([], "infeasible", "A locked teammate no longer meets the role or availability requirements.")]

    for key in locks:
        model.add(choices[key] == 1)
    for role in roles:
        model.add(sum(choice for (_, role_id), choice in choices.items() if role_id == role.id) <= role.seats)
    model.add(sum(assigned.values()) <= capacity)

    common = []
    for slot in sorted(baseline):
        available = model.new_bool_var(f"common:{slot}")
        absent = [chosen for person_id, chosen in assigned.items() if slot not in people[person_id].slots]
        for chosen in absent:
            model.add(available + chosen <= 1)
        model.add(available >= 1 - sum(absent))
        common.append(available)
    model.add(sum(common) >= min_overlap)
    seat_weight = capacity * max((entry["points"] for entry in explanations.values()), default=0) + 2 * len(WEEK) + 1
    model.maximize(seat_weight * sum(assigned.values()) + 2 * sum(common) +
                   sum(explanations[key]["points"] * choice for key, choice in choices.items()))

    results = []
    status = "unknown"
    for _ in range(alternatives + 1):
        remaining = deadline - monotonic()
        if remaining <= 0:
            break
        solver = cp_model.CpSolver()
        solver.parameters.num_search_workers = 1
        solver.parameters.random_seed = 0
        solver.parameters.max_time_in_seconds = remaining
        status_code = solver.solve(model)
        status = solver.status_name(status_code).lower()
        if status_code not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
            break
        selected = [key for key, choice in choices.items() if solver.boolean_value(choice)]
        results.append(result(selected, status))
        if not selected or len(selected) < total_seats:
            break
        model.add(sum(choices[key] for key in selected) < len(selected))
        model.add(sum(assigned.values()) == len(selected))

    reason = ("No team meets the locked assignments and scheduling rules." if status == "infeasible"
              else "The search ended before it found a team.")
    return results or [result([], status, reason)]
