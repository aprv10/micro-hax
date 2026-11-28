from fastapi.testclient import TestClient
import pytest

from backend.app.main import create_app


def login(client, account="maya"):
    response = client.post("/api/demo/login", json={"account": account})
    assert response.status_code == 200
    return {"Authorization": "Bearer " + response.json()["access_token"]}


project = {
    "title": "Campus Bus Tracker",
    "description": "Help students find the next campus bus.",
    "domain": "Community",
    "team_size": 3,
    "min_overlap": 1,
    "deadline": "2027-02-01",
    "required_slots": [2, 1, 1],
    "roles": [{"name": "Frontend", "skills": [{"name": "React", "minimum": 3}]}],
}


def test_profile_changes_persist_without_affecting_other_accounts(client):
    maya = login(client)
    alex = login(client, "alex")
    data = {
        "name": "Maya Chen", "bio": "I build ML tools.", "discoverable": False,
        "portfolio": ["https://example.com/work"], "slots": [33, 3, 33],
        "skills": [{"name": "Research", "proficiency": 2, "learning": True}],
    }
    saved = client.put("/api/profile", headers=maya, json=data)
    assert saved.status_code == 200
    assert saved.json()["slots"] == [3, 33]
    assert saved.json()["skills"] == data["skills"]
    assert saved.json()["discoverable"] is False
    assert client.get("/api/profile", headers=maya).json() == saved.json()
    assert client.get("/api/profile", headers=alex).json()["name"] == "Alex Morgan"


def test_project_owner_roles_and_slots_persist_after_restart(db):
    with TestClient(create_app(db)) as client:
        response = client.post("/api/projects", headers=login(client), json=project)
        assert response.status_code == 201
        created = response.json()
        assert created["state"] == "recruiting"
        assert created["required_slots"] == [1, 2]
        assert created["roles"][0]["skills"] == [{"name": "React", "minimum": 3, "mandatory": True}]
        assert created["members"] == [{"profile_id": "maya", "name": "Maya Chen", "role_id": None}]
    with TestClient(create_app(db)) as client:
        mine = client.get("/api/projects?mine=true", headers=login(client)).json()
        assert {item["title"] for item in mine} == {"Campus Carbon Map", project["title"]}
        visible = client.get("/api/projects/" + created["id"], headers=login(client, "alex"))
        assert visible.json() == created
        assert "preferences" not in visible.json()["members"][0]


@pytest.mark.parametrize("change", [
    {"roles": [{"name": "Frontend", "capacity": 3}]},
    {"roles": [{"name": "Frontend"}, {"name": "frontend"}]},
    {"roles": [{"name": "Testing", "skills": [{"name": "User testing"}, {"name": "user  testing"}]}]},
    {"required_slots": [84]},
])
def test_invalid_project_leaves_no_records(client, change):
    auth = login(client)
    response = client.post("/api/projects", headers=auth, json={**project, **change})
    assert response.status_code == 422
    assert [item["title"] for item in client.get("/api/projects?mine=true", headers=auth).json()] == ["Campus Carbon Map"]


def test_private_project_and_invalid_sessions(client, db):
    maya = login(client)
    alex = login(client, "alex")
    created = client.post("/api/projects", headers=maya, json=project).json()
    url = "/api/projects/" + created["id"]
    with db.session(write=True) as session:
        session.run("UPDATE projects SET state='draft' WHERE id=?", (created["id"],))
    assert client.get(url, headers=maya).status_code == 200
    assert client.get(url, headers=alex).status_code == 404
    assert client.get("/api/profile").status_code == 401
    assert client.get("/api/profile", headers={"Authorization": "Bearer bogus"}).status_code == 401


def test_demo_routes_are_disabled_by_default(db, monkeypatch):
    monkeypatch.delenv("FORMATION_DEMO", raising=False)
    with TestClient(create_app(db)) as client:
        assert client.get("/api/demo/accounts").json() == {"accounts": []}
        assert client.post("/api/demo/login", json={"account": "maya"}).status_code == 404
        assert client.post("/api/demo/login", json={
            "email": "maya@formation.example", "password": "FormationDemo26!",
        }).status_code == 404


def test_demo_credentials_sign_in_to_the_sample_profile(client):
    credentials = {"email": "maya@formation.example", "password": "FormationDemo26!"}
    assert client.post("/api/demo/login", json={**credentials, "password": "wrong"}).status_code == 401
    response = client.post("/api/demo/login", json=credentials)
    assert response.status_code == 200
    profile = client.get("/api/profile", headers={"Authorization": "Bearer " + response.json()["access_token"]})
    assert profile.json()["id"] == "maya"


def test_new_supabase_user_gets_onboarding_profile(db, monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "https://demo.supabase.co")
    monkeypatch.setenv("SUPABASE_PUBLIC_KEY", "test-public-key")

    def verify(url, headers, timeout):
        assert url == "https://demo.supabase.co/auth/v1/user"
        assert headers == {"Authorization": "Bearer supabase-test", "apikey": "test-public-key"}
        assert timeout == 5
        import httpx
        return httpx.Response(200, json={"id": "hosted-student", "user_metadata": {"full_name": "New Student"}},
                              request=httpx.Request("GET", url))

    monkeypatch.setattr("backend.app.auth.httpx.get", verify)
    with TestClient(create_app(db)) as client:
        response = client.get("/api/profile", headers={"Authorization": "Bearer supabase-test"})
        assert response.status_code == 200
        assert response.json()["name"] == "New Student"
        assert response.json()["onboarded"] is False
