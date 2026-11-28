"""Compare three matching approaches on reproducible synthetic teams."""
import argparse
import math
import random
import statistics
from time import perf_counter

from backend.app.matching.optimizer import Candidate, Role, SkillTarget, common_slots, eligible, explain, optimize

ROLES = (
    Role("front", "Frontend", 1, (SkillTarget("react", "React", 4),), (SkillTarget("testing", "Testing", 3),)),
    Role("back", "Backend", 1, (SkillTarget("python", "Python", 4),)),
    Role("design", "Design", 1, (SkillTarget("research", "Research", 4),)),
    Role("data", "Data", 1, (SkillTarget("sql", "SQL", 4),)),
)
SKILLS = ("react", "python", "research", "sql", "testing")
DOMAIN = "education"
MINIMUM = 2


def synthetic(rng, size, index):
    owner = Candidate("owner", "Owner", {}, frozenset(range(12)))
    # Students tend to be available in one part of the week, with occasional overlap elsewhere.
    people = []
    for number in range(size):
        block = rng.randrange(3) * 4
        slots = {slot for slot in range(block, block + 4) if rng.random() < 0.8}
        slots.update(slot for slot in range(12) if rng.random() < 0.10)
        skills = {skill: rng.randrange(3, 6) for skill in SKILLS if rng.random() < 0.38}
        if index % 7 == 0:
            skills.pop("sql", None)
        people.append(Candidate(str(number), f"Student {number}", skills, frozenset(slots),
                                frozenset({DOMAIN}) if rng.random() < 0.3 else frozenset()))
    return people, owner


def ranking(people, roles, fixed, *, consider_team):
    ranked = {}
    for role in roles:
        options = [person for person in people if eligible(person, role, frozenset())
                   and len(common_slots([*fixed, person])) >= MINIMUM]
        ranked[role.id] = sorted(options, key=lambda person: (
            -explain(person, role, DOMAIN)["points"], -len(common_slots([*fixed, person])), person.id
        ))
    picked = []
    used = set()
    team = list(fixed)
    for role in roles:
        options = ranked[role.id]
        if consider_team:
            options = [person for person in options if person.id not in used
                       and len(common_slots([*team, person])) >= MINIMUM]
        choice = options[0] if options else None
        if choice and choice.id not in used:
            picked.append((choice.id, role.id))
            used.add(choice.id)
            team.append(choice)
    return picked


def evaluate(pairs, people, roles, fixed):
    by_person = {person.id: person for person in people}
    by_role = {role.id: role for role in roles}
    shared = len(common_slots([*fixed, *(by_person[person] for person, _ in pairs)]))
    needed = sum(len(role.required) * role.seats for role in roles)
    covered = sum(len(by_role[role].required) for _, role in pairs)
    score = sum(explain(by_person[person], by_role[role], DOMAIN)["points"] for person, role in pairs)
    return len(pairs) / sum(role.seats for role in roles), covered / needed, shared, score + 2 * shared


def solve(kind, people, roles, fixed):
    started = perf_counter()
    if kind == "Constraint solver":
        option = optimize(people, roles, fixed=fixed, capacity=sum(role.seats for role in roles),
                          min_overlap=MINIMUM, domain=DOMAIN, alternatives=0)[0]
        pairs = [(entry["profile_id"], entry["role_id"]) for entry in option["assignments"]]
    else:
        pairs = ranking(people, roles, fixed, consider_team=kind == "Greedy")
    elapsed = (perf_counter() - started) * 1000
    return pairs, elapsed


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--trials", type=int, default=120)
    parser.add_argument("--people", type=int, default=24)
    parser.add_argument("--seed", type=int, default=2701)
    args = parser.parse_args()
    if args.trials < 1 or args.people < 4:
        parser.error("use at least one trial and four students")
    rng = random.Random(args.seed)
    kinds = ("Individual ranking", "Greedy", "Constraint solver")
    scores = {kind: [] for kind in kinds}
    recoveries = {kind: [] for kind in kinds}
    for index in range(args.trials):
        people, owner = synthetic(rng, args.people, index)
        optimal = []
        for kind in kinds:
            pairs, elapsed = solve(kind, people, ROLES, [owner])
            role, skill, shared, score = evaluate(pairs, people, ROLES, [owner])
            scores[kind].append((role, skill, role == 1 and shared >= MINIMUM, shared, score, elapsed))
            if kind == "Constraint solver" and role == 1 and shared >= MINIMUM:
                optimal = pairs
        if not optimal:
            continue
        accepted, declined = optimal[:2]
        confirmed = next(person for person in people if person.id == accepted[0])
        remaining = [person for person in people if person.id not in {accepted[0], declined[0]}]
        roles = [role for role in ROLES if role.id != accepted[1]]
        for kind in kinds:
            pairs, _ = solve(kind, remaining, roles, [owner, confirmed])
            coverage, _, shared, _ = evaluate(pairs, remaining, roles, [owner, confirmed])
            recoveries[kind].append(coverage == 1 and shared >= MINIMUM)

    print(f"Synthetic dataset: {args.trials} trials, {args.people} students per trial, seed {args.seed}.")
    print(f"Replacement trials: {len(recoveries[kinds[0]])}.")
    print("| Approach | Roles | Required skills | Full feasible teams | Shared hours | Points | Median ms | P95 ms | Replacement |")
    print("| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |")
    for kind in kinds:
        roles, skills, feasible, shared, points, elapsed = zip(*scores[kind])
        mean = statistics.mean
        p95 = sorted(elapsed)[max(0, math.ceil(len(elapsed) * .95) - 1)]
        recovery = f"{mean(recoveries[kind]):.1%}" if recoveries[kind] else "—"
        print(f"| {kind} | {mean(roles):.1%} | {mean(skills):.1%} | {mean(feasible):.1%} |"
              f" {2 * mean(shared):.1f} | {mean(points):.1f} | {statistics.median(elapsed):.3f} | {p95:.3f} | {recovery} |")


if __name__ == "__main__":
    main()
