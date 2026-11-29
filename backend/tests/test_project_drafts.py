import json

import httpx
import pytest

from backend.app.services import project_drafts
from backend.tests.test_invitations import login

GOAL = "I want to build a campus study group finder."
PROJECT = {"title": "Study group finder", "description": GOAL, "team_size": 2, "roles": [{"name": "Developer"}]}


def test_provider_response_is_validated_cached_and_budgeted(client, db, monkeypatch):
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setenv("FORMATION_GROQ_DAILY_DRAFTS", "7")
    calls = []

    def response(url, **request):
        calls.append(request["json"])
        assert "Alex Morgan" not in str(request["json"])
        return httpx.Response(200, request=httpx.Request("POST", url), json={
            "choices": [{"message": {"content": json.dumps(PROJECT)}}],
            "usage": {"prompt_tokens": 100, "completion_tokens": 80},
        })

    monkeypatch.setattr(project_drafts.httpx, "post", response)
    maya = login(client, "maya")
    first = client.post("/api/agent/interpret", headers=maya, json={"goal": GOAL})
    assert first.json()["source"] == "groq"
    assert first.json()["project"]["title"] == PROJECT["title"]
    assert client.post("/api/agent/interpret", headers=maya, json={"goal": GOAL}).json()["source"] == "cache"
    assert len(calls) == 1
    assert calls[0]["messages"][-1]["content"] == GOAL
    for number in range(2, 8):
        draft = client.post("/api/agent/interpret", headers=maya, json={"goal": f"Build campus project {number}."})
        assert draft.json()["source"] == "groq"
    alex = login(client, "alex")
    capped = client.post("/api/agent/interpret", headers=alex, json={"goal": "Build a different campus project."})
    assert capped.json()["source"] == "template"
    assert len(calls) == 7
    assert all(project["title"] != PROJECT["title"] for project in client.get("/api/projects?mine=true", headers=maya).json())
    with db.session() as session:
        assert session.one("SELECT SUM(input_tokens) AS input_tokens, SUM(output_tokens) AS output_tokens FROM ai_draft_runs") == {
            "input_tokens": 700, "output_tokens": 560,
        }


@pytest.mark.parametrize("state", ["limited", "unavailable", "invalid"])
def test_provider_failure_keeps_an_editable_draft(client, db, monkeypatch, state):
    monkeypatch.setenv("GROQ_API_KEY", "test-key")

    def response(url, **request):
        if state == "unavailable":
            raise httpx.ReadTimeout("timed out")
        return httpx.Response(429 if state == "limited" else 200, request=httpx.Request("POST", url),
                              json={"choices": [{"message": {"content": "{}"}}]})

    monkeypatch.setattr(project_drafts.httpx, "post", response)
    maya = login(client, "maya")
    reply = client.post("/api/agent/interpret", headers=maya, json={"goal": GOAL})
    assert reply.json()["source"] == "template"
    assert reply.json()["project"]["roles"][0]["name"]
    with db.session() as session:
        assert session.one("SELECT state FROM ai_draft_runs")["state"] == state
