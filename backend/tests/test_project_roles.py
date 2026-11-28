def login(client, account):
    token = client.post("/api/demo/login", json={"account": account}).json()["access_token"]
    return {"Authorization": "Bearer " + token}


def owned_project(client, auth):
    return client.get("/api/projects?mine=true", headers=auth).json()[0]


def role_update(project, roles=None, **changes):
    return {
        "version": project["roles_version"],
        "team_size": project["team_size"],
        "roles": roles if roles is not None else [
            {key: role[key] for key in ("id", "name", "capacity", "skills")} for role in project["roles"]
        ],
        **changes,
    }


def test_only_owner_can_edit_and_stale_changes_are_rejected(client):
    maya, alex = login(client, "maya"), login(client, "alex")
    project_id = owned_project(client, maya)["id"]
    path = f"/api/projects/{project_id}"
    project = client.get(path, headers=maya).json()
    update = role_update(project)
    update["roles"][0]["name"] = "API developer"
    assert client.put(path + "/roles", headers=alex, json=update).status_code == 403
    saved = client.put(path + "/roles", headers=maya, json=update)
    assert saved.status_code == 200, saved.text
    assert "API developer" in {role["name"] for role in saved.json()["roles"]}
    assert client.put(path + "/roles", headers=maya, json=update).status_code == 409


def test_close_keeps_history_and_pending_places_cannot_be_removed(client):
    maya = login(client, "maya")
    project_id = owned_project(client, maya)["id"]
    path = f"/api/projects/{project_id}"
    project = client.get(path, headers=maya).json()
    frontend = next(role for role in project["roles"] if role["name"] == "Frontend developer")
    proposal = client.post(path + "/proposals", headers=maya, json={
        "invitations": [{"profile_id": "alex", "role_id": frontend["id"], "message": "Can you build the interface?"}],
    }).json()
    [invite] = client.post(f"/api/proposals/{proposal['id']}/approve", headers=maya).json()
    update = role_update(project)
    update["roles"] = [role for role in update["roles"] if role["id"] != frontend["id"]]
    assert client.put(path + "/roles", headers=maya, json=update).status_code == 409
    assert client.post(f"/api/invitations/{invite['id']}/cancel", headers=maya).status_code == 200
    closed = client.put(path + "/roles", headers=maya, json=update)
    assert closed.status_code == 200, closed.text
    assert not any(role["id"] == frontend["id"] for role in closed.json()["roles"])
    assert client.get(path + "/invitations", headers=maya).json()[0]["role"] == frontend["name"]
    reused = role_update(closed.json(), roles=[*update["roles"], {
        "name": frontend["name"], "capacity": 1, "skills": [],
    }])
    assert client.put(path + "/roles", headers=maya, json=reused).status_code == 200


def test_new_demo_profile_is_separate_and_project_creation_waits_for_setup(client):
    tokens = [client.post("/api/demo/onboarding").json()["access_token"] for _ in range(2)]
    users = [{"Authorization": "Bearer " + token} for token in tokens]
    first, second = [client.get("/api/profile", headers=user).json() for user in users]
    assert first["id"] != second["id"] and not first["onboarded"] and not first["discoverable"]
    project = {"title": "Test project", "description": "A demo", "roles": [{"name": "Builder"}]}
    assert client.post("/api/projects", headers=users[0], json=project).status_code == 409
    assert client.put("/api/profile", headers=users[0], json={"name": "Sam"}).status_code == 200
    assert client.post("/api/projects", headers=users[0], json=project).status_code == 201
    assert not client.get("/api/profile", headers=users[1]).json()["onboarded"]
