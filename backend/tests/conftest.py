import pytest
from fastapi.testclient import TestClient

from backend.app.db import Database
from backend.app.main import create_app


@pytest.fixture
def db(tmp_path, monkeypatch):
    monkeypatch.setenv("FORMATION_DEMO", "1")
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    return Database(url="", path=tmp_path / "test.sqlite3")


@pytest.fixture
def client(db):
    with TestClient(create_app(db)) as client:
        yield client
