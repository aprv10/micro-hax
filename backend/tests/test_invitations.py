from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from backend.app.db import ROOT, Database


def login(client, account):
    response = client.post("/api/demo/login", json={"account": account})
    assert response.status_code == 200
    return {"Authorization": "Bearer " + response.json()["access_token"]}


def make_project(client, owner, roles=1):
    openings = [{"name": "Frontend", "skills": [{"name": "React", "minimum": 3}]}]
    if roles == 2:
        openings.append({"name": "Backend", "skills": [{"name": "Python", "minimum": 4}]})
    response = client.post("/api/projects", headers=owner, json={
        "title": "Student Events", "description": "A campus events finder.", "team_size": roles + 1, "roles": openings,
    })
    assert response.status_code == 201
    project = response.json()
    return "/api/projects/" + project["id"], {role["name"]: role["id"] for role in project["roles"]}


def draft(client, owner, path, role, account, message="Can you join our project?"):
    response = client.post(path + "/proposals", headers=owner, json={
        "invitations": [{"profile_id": account, "role_id": role, "message": message}],
    })
    assert response.status_code == 200, response.text
    return response.json()


def approve(client, owner, proposal):
    return client.post("/api/proposals/" + proposal["id"] + "/approve", headers=owner)


def test_approval_is_exact_private_and_safe_to_retry(client):
    maya, alex, eli = (login(client, account) for account in ("maya", "alex", "eli"))
    path, roles = make_project(client, maya)
    assert client.post(path + "/optimize", headers=eli, json={}).status_code == 403
    proposal = draft(client, maya, path, roles["Frontend"], "alex", "Please lead the accessibility work.")
    assert draft(client, maya, path, roles["Frontend"], "alex", "Please lead the accessibility work.") == proposal
    assert client.get("/api/inbox", headers=alex).json() == []
    assert approve(client, eli, proposal).status_code == 404
    send = client.post("/api/proposals/" + proposal["id"] + "/approve", headers=maya,
                       json={"invitations": [{"profile_id": "eli", "message": "Tampered"}]})
    assert send.status_code == 200
    [invite] = send.json()
    assert invite["profile_id"] == "alex" and invite["message"] == proposal["invitations"][0]["message"]
    assert approve(client, maya, proposal).json() == [invite]
    assert client.get("/api/inbox", headers=eli).json() == []
    assert client.get(path + "/invitations", headers=eli).status_code == 403
    assert client.get(path, headers=maya).json()["roles"][0]["reserved"] == 1
    decision = "/api/invitations/" + invite["id"] + "/respond"
    assert client.post(decision, headers=eli, json={"decision": "accept"}).status_code == 404
    assert client.post(decision, headers=alex, json={"decision": "accept"}).json()["state"] == "accepted"
    assert client.post(decision, headers=alex, json={"decision": "decline"}).status_code == 409
    project = client.get(path, headers=maya).json()
    assert project["state"] == "ready"
    assert {member["profile_id"] for member in project["members"]} == {"maya", "alex"}
    assert project["roles"][0]["reserved"] == 0
    assert client.get(path, headers=eli).status_code == 404


def test_declining_frees_the_role_and_keeps_accepted_members(client):
    maya, alex, priya = (login(client, account) for account in ("maya", "alex", "priya"))
    path, roles = make_project(client, maya, roles=2)
    [first] = approve(client, maya, draft(client, maya, path, roles["Frontend"], "alex")).json()
    [second] = approve(client, maya, draft(client, maya, path, roles["Backend"], "priya")).json()
    assert client.post(f"/api/invitations/{second['id']}/respond", headers=priya,
                       json={"decision": "accept"}).status_code == 200
    assert client.post(f"/api/invitations/{first['id']}/respond", headers=alex,
                       json={"decision": "decline"}).status_code == 200
    match = client.post(path + "/optimize", headers=maya, json={})
    assert match.status_code == 200, match.text
    [replacement] = match.json()["options"][0]["assignments"]
    assert replacement["profile_id"] == "eli" and replacement["role_id"] == roles["Frontend"]
    assert {member["profile_id"] for member in client.get(path, headers=maya).json()["members"]} == {"maya", "priya"}


def test_concurrent_approvals_reserve_only_one_last_place_and_acceptance_is_idempotent(client):
    maya, alex, eli = (login(client, account) for account in ("maya", "alex", "eli"))
    path, roles = make_project(client, maya)
    candidates = ("alex", "eli")
    drafts = [draft(client, maya, path, roles["Frontend"], account) for account in candidates]
    barrier = Barrier(2)

    def submit(proposal):
        barrier.wait(timeout=4)
        return approve(client, maya, proposal)

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(submit, drafts))
    assert sorted(response.status_code for response in outcomes) == [200, 409]
    [invite] = next(response.json() for response in outcomes if response.status_code == 200)
    recipient = alex if invite["profile_id"] == "alex" else eli
    decision = f"/api/invitations/{invite['id']}/respond"

    def accept(_):
        barrier.wait(timeout=4)
        return client.post(decision, headers=recipient, json={"decision": "accept"})

    with ThreadPoolExecutor(max_workers=2) as pool:
        outcomes = list(pool.map(accept, range(2)))
    assert [response.status_code for response in outcomes] == [200, 200]
    project = client.get(path, headers=maya).json()
    assert len(project["members"]) == 2 and project["roles"][0]["filled"] == 1


def test_cancel_releases_a_reservation_and_private_profiles_are_excluded(client):
    maya, alex = (login(client, account) for account in ("maya", "alex"))
    path, roles = make_project(client, maya)
    [invite] = approve(client, maya, draft(client, maya, path, roles["Frontend"], "alex")).json()
    path_cancel = f"/api/invitations/{invite['id']}/cancel"
    assert client.post(path_cancel, headers=alex).status_code == 403
    assert client.post(path_cancel, headers=maya).json()["state"] == "cancelled"
    assert client.get(path, headers=maya).json()["roles"][0]["reserved"] == 0
    profile = client.get("/api/profile", headers=alex).json()
    data = {key: value for key, value in profile.items() if key not in {"id", "onboarded"}}
    assert client.put("/api/profile", headers=alex, json={**data, "discoverable": False}).status_code == 200
    suggestion = client.post(path + "/optimize", headers=maya, json={}).json()["options"][0]
    assert [entry["profile_id"] for entry in suggestion["assignments"]] == ["eli"]


def test_expired_proposals_and_cross_project_roles_are_rejected(client, db):
    maya = login(client, "maya")
    path, roles = make_project(client, maya)
    another_path, _ = make_project(client, maya)
    invalid = client.post(another_path + "/proposals", headers=maya, json={
        "invitations": [{"profile_id": "alex", "role_id": roles["Frontend"], "message": "Hello"}],
    })
    assert invalid.status_code == 422
    proposal = draft(client, maya, path, roles["Frontend"], "alex")
    with db.session(write=True) as session:
        session.run("UPDATE invitation_proposals SET created=1, expires=2 WHERE id=?", (proposal["id"],))
    assert approve(client, maya, proposal).status_code == 409
    assert client.get(path + "/invitations", headers=maya).json() == []


def test_profile_changes_are_checked_at_approval_and_acceptance(client):
    maya, alex = (login(client, account) for account in ("maya", "alex"))
    path, roles = make_project(client, maya)
    proposal = draft(client, maya, path, roles["Frontend"], "alex")
    profile = client.get("/api/profile", headers=alex).json()
    data = {key: value for key, value in profile.items() if key not in {"id", "onboarded"}}
    assert client.put("/api/profile", headers=alex, json={**data, "discoverable": False}).status_code == 200
    assert approve(client, maya, proposal).status_code == 409
    assert client.get("/api/inbox", headers=alex).json() == []
    assert client.put("/api/profile", headers=alex, json=data).status_code == 200
    [invite] = approve(client, maya, proposal).json()
    assert client.put("/api/profile", headers=alex, json={**data, "slots": []}).status_code == 200
    decision = f"/api/invitations/{invite['id']}/respond"
    assert client.post(decision, headers=alex, json={"decision": "accept"}).status_code == 409
    assert client.get(path, headers=maya).json()["member_count"] == 1
    assert client.post(decision, headers=alex, json={"decision": "decline"}).status_code == 200


def test_existing_phase_one_database_keeps_its_profiles_when_upgraded(tmp_path):
    db = Database(url="", path=tmp_path / "phase-one.sqlite3")
    with db.session() as session:
        session.connection.executescript((ROOT / "database/migrations/001_core.sql").read_text(encoding="utf-8"))
        session.run("INSERT INTO profiles(id, name) VALUES (?, ?)", ("before", "Existing Student"))
    db.migrate()
    with db.session() as session:
        applied = session.all("SELECT name FROM formation_migrations ORDER BY name")
    db.migrate()
    with db.session() as session:
        assert session.one("SELECT name FROM profiles WHERE id='before'") == {"name": "Existing Student"}
        assert session.one("SELECT COUNT(*) AS total FROM invitations") == {"total": 0}
        assert session.all("SELECT name FROM formation_migrations ORDER BY name") == applied
        assert {"name": "010_idea_conversations.sql"} in applied
        assert session.one("SELECT COUNT(*) AS total FROM idea_conversations") == {"total": 0}
