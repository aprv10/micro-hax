import json
from concurrent.futures import ThreadPoolExecutor
from threading import Event
from uuid import uuid4

import httpx

from backend.app.services import idea_conversations, project_drafts
from backend.tests.test_invitations import login

PATH = "/api/idea-conversations"
IDEA = "I want to build a campus carbon map."


def test_combined_feedback_matching_and_private_history(client, db, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    calls = []

    def respond(url, **request):
        calls.append(request["json"]["messages"])
        if "project draft" in calls[-1][0]["content"]:
            result = {"title": "Carbon map", "description": IDEA, "roles": [{"name": "Developer"}]}
        else:
            result = {"feedback": "Start with one building and check how students read the map.",
                      "topics": ["carbon"], "skills": []}
        return httpx.Response(200, request=httpx.Request("POST", url), json={
            "choices": [{"message": {"content": json.dumps(result)}}],
        })

    monkeypatch.setattr(project_drafts.httpx, "post", respond)
    alex, maya = login(client, "alex"), login(client, "maya")
    key = str(uuid4())
    details = PATH + "/" + key
    payload = {"id": key, "message": IDEA}
    assert client.post(PATH, json=payload).status_code == 401
    first = client.post(PATH, headers=alex, json=payload)
    assert first.status_code == 200, first.text
    turn = first.json()["turns"][0]
    assert turn["source"] == "groq" and "one building" in turn["feedback"]
    assert [item["title"] for item in turn["matches"]] == ["Campus Carbon Map"]
    assert turn["draft"] is None
    assert client.post(PATH, headers=alex, json=payload).json() == first.json()
    assert len(calls) == 1
    assert client.get(details, headers=maya).status_code == 404
    assert client.delete(details, headers=maya).status_code == 404
    assert client.get(PATH, headers=maya).json()["items"] == []

    follow_up = {"request_id": str(uuid4()), "version": 1, "message": "Focus on the library first."}
    second = client.post(details + "/turns", headers=alex, json=follow_up)
    assert second.json()["version"] == 2
    assert follow_up["message"] in calls[-1][-1]["content"]
    assert IDEA in calls[-1][-1]["content"]
    assert all("Maya Chen" not in str(call) for call in calls)
    assert client.post(details + "/turns", headers=alex,
                       json={**follow_up, "request_id": str(uuid4())}).status_code == 409
    assert len(calls) == 2
    draft = client.post(details + "/turns", headers=alex, json={"request_id": str(uuid4()), "version": 2})
    assert draft.json()["turns"][-1]["draft"]["project"]["title"] == "Carbon map"
    assert len(calls) == 3
    alex_again = login(client, "alex")
    assert client.get(PATH, headers=alex_again).json()["items"][0]["id"] == key
    assert client.get(details + "?before=2", headers=alex_again).json()["turns"] == [turn]
    assert client.get(details, headers=alex_again).json()["turns"] == draft.json()["turns"]

    project = turn["matches"][0]["id"]
    with db.session(write=True) as session:
        session.run("UPDATE projects SET state='completed' WHERE id=?", (project,))
    assert client.get(details, headers=alex).json()["turns"][0]["matches"] == []
    assert client.delete(details, headers=alex).json() == {"deleted": True}
    assert client.get(details, headers=alex_again).status_code == 404
    assert client.post(PATH, headers=alex, json=payload).status_code == 404
    with db.session() as session:
        assert session.all("SELECT * FROM idea_turns") == []
        assert session.one("SELECT title FROM idea_conversations") == {"title": ""}
        assert all(row["result"] is None for row in session.all("SELECT result FROM ai_draft_runs"))


def test_fallback_and_cross_origin_delete(client, monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    alex = login(client, "alex")
    idea_id = str(uuid4())
    response = client.post(PATH, headers=alex, json={"id": idea_id, "message": "Build a violin tuning robot."})
    assert response.status_code == 200, response.text
    turn = response.json()["turns"][0]
    assert turn["source"] == "basic" and turn["matches"] == [] and turn["feedback"]
    details = PATH + "/" + idea_id
    draft = client.post(details + "/turns", headers=alex, json={"request_id": str(uuid4()), "version": 1})
    assert draft.json()["turns"][-1]["draft"]["source"] == "template"
    preflight = client.options(details, headers={"Origin": "https://localhost",
        "Access-Control-Request-Method": "DELETE", "Access-Control-Request-Headers": "authorization"})
    assert preflight.status_code == 200


def test_two_devices_cannot_append_the_same_position(client, monkeypatch):
    monkeypatch.delenv("GROQ_API_KEY", raising=False)
    alex = login(client, "alex")
    idea_id = str(uuid4())
    assert client.post(PATH, headers=alex, json={"id": idea_id, "message": IDEA}).status_code == 200
    details = PATH + "/" + idea_id
    entered, release = Event(), Event()
    prepare = idea_conversations.prepare_reply

    def slow_reply(*args):
        entered.set()
        assert release.wait(10)
        return prepare(*args)

    monkeypatch.setattr(idea_conversations, "prepare_reply", slow_reply)
    first = {"request_id": str(uuid4()), "version": 1, "message": "Start with the library."}
    with ThreadPoolExecutor(max_workers=1) as executor:
        future = executor.submit(client.post, details + "/turns", headers=alex, json=first)
        try:
            assert entered.wait(5)
            competing = {**first, "request_id": str(uuid4()), "message": "Start with the dining hall."}
            assert client.post(details + "/turns", headers=alex, json=competing).status_code == 409
        finally:
            release.set()
        assert future.result(10).status_code == 200
    assert client.post(details + "/turns", headers=alex, json=first).json()["version"] == 2
