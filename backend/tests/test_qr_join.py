from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from backend.tests.test_invitations import login, make_project


def issue(client, owner, path, role, minutes=15):
    response = client.post(path + "/join-tokens", headers=owner, json={"role_id": role, "minutes": minutes})
    assert response.status_code == 201, response.text
    return response.json()


def test_qr_preview_does_not_join_and_confirm_updates_team(client):
    owner, student, outsider = [login(client, account) for account in ("maya", "alex", "eli")]
    path, roles = make_project(client, owner)
    frontend = roles["Frontend"]
    assert client.post(path + "/join-tokens", headers=student, json={"role_id": frontend}).status_code == 403
    grant = issue(client, owner, path, frontend)
    public = client.get(path + "/join-tokens", headers=owner).json()[0]
    assert "code" not in public and "token_hash" not in public
    request = {"code": grant["code"], "project_id": path.rsplit("/", 1)[1], "role_id": frontend}
    preview = client.post("/api/join/preview", headers=student, json={"code": grant["code"]})
    assert preview.json()["role"] == "Frontend" and preview.json()["blocked"] is None
    assert client.get(path, headers=owner).json()["member_count"] == 1
    assert client.post("/api/join/confirm", headers=student, json={**request, "role_id": "wrong"}).status_code == 409
    assert client.post("/api/join/confirm", headers=student, json=request).json()["joined"]
    assert client.get(path, headers=owner).json()["member_count"] == 2
    assert client.post("/api/join/confirm", headers=student, json=request).json()["joined"]
    assert client.post("/api/join/confirm", headers=outsider, json=request).status_code == 410
    assert len(client.get("/api/notifications", headers=owner).json()) == 1


def test_expired_and_revoked_codes_are_rejected(client, db):
    owner, student = [login(client, account) for account in ("maya", "alex")]
    path, roles = make_project(client, owner)
    expired = issue(client, owner, path, roles["Frontend"])
    with db.session(write=True) as session:
        session.run("UPDATE team_join_tokens SET created=1, expires=61 WHERE id=?", (expired["id"],))
    assert client.post("/api/join/preview", headers=student, json={"code": expired["code"]}).status_code == 410
    active = issue(client, owner, path, roles["Frontend"])
    endpoint = path + "/join-tokens/" + active["id"] + "/revoke"
    assert client.post(endpoint, headers=student).status_code == 403
    assert client.post(endpoint, headers=owner).json()["state"] == "revoked"
    assert client.post("/api/join/preview", headers=student, json={"code": active["code"]}).status_code == 410


def test_concurrent_code_uses_cannot_enroll_two_students(client):
    owner, first, second = [login(client, account) for account in ("maya", "alex", "eli")]
    path, roles = make_project(client, owner)
    code = issue(client, owner, path, roles["Frontend"])["code"]
    payload = {"code": code, "project_id": path.rsplit("/", 1)[1], "role_id": roles["Frontend"]}
    barrier = Barrier(2)

    def accept(headers):
        barrier.wait(timeout=3)
        return client.post("/api/join/confirm", headers=headers, json=payload).status_code

    with ThreadPoolExecutor(max_workers=2) as threads:
        assert sorted(threads.map(accept, [first, second])) == [200, 410]
    assert client.get(path, headers=owner).json()["member_count"] == 2
