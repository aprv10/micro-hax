from backend.app.matching.optimizer import Candidate, Role, SkillTarget, optimize


def person(name, slots, **skills):
    return Candidate(name, name, skills, frozenset(slots))


frontend = Role("front", "Frontend", 1, (SkillTarget("react", "React", 3),))
backend = Role("back", "Backend", 1, (SkillTarget("python", "Python", 4),))
owner = person("owner", [0, 1])


def test_composition_preserves_flexible_student_for_the_harder_role():
    flexible = person("flexible", [0, 1], react=5, python=5)
    specialist = person("frontend", [0, 1], react=4)
    result, *_ = optimize([flexible, specialist], [frontend, backend], fixed=[owner], capacity=2, min_overlap=2)
    assert result["complete"]
    assert {(entry["profile_id"], entry["role_id"]) for entry in result["assignments"]} == {
        ("flexible", "back"), ("frontend", "front"),
    }
    assert result["shared_slots"] == [0, 1]


def test_two_individually_eligible_people_can_have_no_time_together():
    candidates = [person("a", [0], react=5), person("b", [1], python=5)]
    [result] = optimize(candidates, [frontend, backend], fixed=[owner], capacity=2, min_overlap=1)
    assert result["status"] == "optimal"
    assert not result["complete"]
    assert len(result["assignments"]) == len(result["unfilled"]) == len(result["shared_slots"]) == 1


def test_locked_assignment_is_preserved_even_when_coverage_decreases():
    flexible = person("flexible", [0, 1], react=5, python=5)
    specialist = person("frontend", [0, 1], react=4)
    [result] = optimize([flexible, specialist], [frontend, backend], fixed=[owner], capacity=2,
                        min_overlap=1, locks=[("flexible", "front")])
    assert result["assignments"][0]["profile_id"] == "flexible"
    assert result["assignments"][0]["role_id"] == "front"
    assert result["unfilled"] == [{"role": "Backend", "count": 1}]


def test_ineligible_locks_and_missing_owner_schedule_never_fabricate_assignments():
    candidates = [person("student", [0], react=2)]
    [invalid_lock] = optimize(candidates, [frontend], fixed=[owner], capacity=1, min_overlap=1,
                              locks=[("student", "front")])
    [invalid_window] = optimize(candidates, [frontend], fixed=[owner], capacity=1, min_overlap=1,
                                required_slots=frozenset({2}))
    for result in (invalid_lock, invalid_window):
        assert result["status"] == "infeasible"
        assert result["assignments"] == []
        assert result["reason"]


def test_alternatives_are_distinct_and_duplicate_people_do_not_fill_two_roles():
    first = person("first", [0, 1], react=5, python=5)
    second = person("second", [0, 1], react=4, python=5)
    primary, alternative = optimize([first, second, first], [frontend, backend], fixed=[owner],
                                    capacity=2, min_overlap=1)
    assert primary["complete"] and alternative["complete"]
    assert primary["assignments"] != alternative["assignments"]
    for option in (primary, alternative):
        assert len({entry["profile_id"] for entry in option["assignments"]}) == 2


def test_empty_pool_returns_the_unmet_role():
    [result] = optimize([], [frontend], fixed=[owner], capacity=1, min_overlap=1)
    assert result["assignments"] == []
    assert result["unfilled"] == [{"role": "Frontend", "count": 1}]
