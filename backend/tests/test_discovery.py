from concurrent.futures import ThreadPoolExecutor

from backend.tests.test_invitations import approve, draft, login, make_project


def test_discover_filters_skills_and_keeps_schedules_private(client):
    alex = login(client, "alex")
    view = client.get("/api/discover/projects", headers=alex,
                      params={"q": "Carbon", "skill": "  react  ", "shared_blocks": 2}).json()
    [project] = view["items"]
    assert project["title"] == "Campus Carbon Map"
    assert project["qualifying_roles"] == ["Frontend developer"]
    assert project["shared_blocks"] >= 2
    maya = login(client, "maya")
    people = client.get("/api/discover/people", headers=maya,
                        params={"skill": "React", "proficiency": 5, "limit": 1}).json()
    assert [person["name"] for person in people["items"]] == ["Alex Morgan"]
    assert not people["has_more"]
    assert "slots" not in people["items"][0] and "preferences" not in people["items"][0]
    profile = client.get("/api/profile", headers=alex).json()
    data = {key: value for key, value in profile.items() if key not in {"id", "onboarded"}}
    assert client.put("/api/profile", headers=alex, json={**data, "discoverable": False}).status_code == 200
    private_result = client.get("/api/discover/people", headers=maya, params={"q": "Alex Morgan"}).json()
    assert private_result["items"] == []
    assert client.get("/api/discover/projects", headers=maya, params={"q": "%"}).json()["items"] == []


def test_application_does_not_bypass_a_reserved_place(client):
    maya, alex, eli = [login(client, user) for user in ("maya", "alex", "eli")]
    path, roles = make_project(client, maya)
    payload = {"role_id": roles["Frontend"], "message": "I'll build accessible frontend screens."}
    application = client.post(path + "/applications", headers=alex, json=payload)
    assert application.status_code == 201, application.text
    item = application.json()
    assert client.post(path + "/applications", headers=alex, json=payload).json()["id"] == item["id"]
    assert client.get("/api/applications", headers=maya).json()[0]["direction"] == "received"
    assert client.get("/api/applications", headers=eli).json() == []
    change = "/api/applications/" + item["id"] + "/respond"
    assert client.post(change, headers=eli, json={"decision": "accept"}).status_code == 404
    assert client.get(path + "/plan", headers=alex).status_code == 403
    proposed = draft(client, maya, path, roles["Frontend"], "eli")
    invite = approve(client, maya, proposed).json()[0]
    assert client.post(change, headers=maya, json={"decision": "accept"}).status_code == 409
    assert client.post("/api/invitations/" + invite["id"] + "/cancel", headers=maya).status_code == 200
    assert client.post(change, headers=maya, json={"decision": "accept"}).json()["state"] == "accepted"
    assert client.get(path, headers=alex).json()["state"] == "ready"
    plan = client.get(path + "/plan", headers=alex).json()
    assert {item["role"] for item in plan["responsibilities"]} == {"Project lead", "Frontend"}
    assert plan["shared_slots"]


def test_competing_applications_leave_only_one_member(client):
    maya, alex, eli = [login(client, user) for user in ("maya", "alex", "eli")]
    path, roles = make_project(client, maya)
    payload = {"role_id": roles["Frontend"], "message": "I can contribute React."}
    items = [client.post(path + "/applications", headers=account, json=payload).json() for account in (alex, eli)]

    def decide(item):
        return client.post("/api/applications/" + item["id"] + "/respond", headers=maya,
                           json={"decision": "accept"}).status_code

    with ThreadPoolExecutor(max_workers=2) as threads:
        assert sorted(threads.map(decide, items)) == [200, 409]
    assert {item["state"] for item in client.get("/api/applications", headers=maya).json()} == {"accepted", "closed"}
    assert client.get(path, headers=maya).json()["member_count"] == 2


def test_applicant_can_withdraw_and_role_rename_closes_application(client):
    maya, alex = [login(client, user) for user in ("maya", "alex")]
    path, roles = make_project(client, maya)
    payload = {"role_id": roles["Frontend"], "message": "I can contribute React."}
    item = client.post(path + "/applications", headers=alex, json=payload).json()
    withdraw = "/api/applications/" + item["id"] + "/withdraw"
    assert client.post(withdraw, headers=maya).status_code == 404
    assert client.post(withdraw, headers=alex).json()["state"] == "withdrawn"
    assert client.post(withdraw, headers=alex).json()["state"] == "withdrawn"
    second = client.post(path + "/applications", headers=alex, json=payload).json()
    assert item["id"] != second["id"]
    project = client.get(path, headers=maya).json()
    edit = {"version": project["roles_version"], "team_size": project["team_size"],
            "roles": [{"id": roles["Frontend"], "name": "Interface developer", "capacity": 1,
                       "skills": project["roles"][0]["skills"]}]}
    assert client.put(path + "/roles", headers=maya, json=edit).status_code == 200
    assert client.get("/api/applications", headers=alex).json()[0]["state"] in {"closed", "withdrawn"}
    assert {item["state"] for item in client.get("/api/applications", headers=alex).json()} == {"closed", "withdrawn"}
