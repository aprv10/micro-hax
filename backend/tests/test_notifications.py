from backend.app.services.notifications import dispatch, notify
from backend.tests.test_invitations import login


def test_notification_delivery_uses_only_the_recipient_devices(client, db):
    maya, alex = [login(client, account) for account in ("maya", "alex")]
    first = "test_maya_device_token_123456789"
    second = "test_alex_device_token_123456789"
    assert client.post("/api/devices/register", headers=maya, json={"token": first}).status_code == 200
    assert client.post("/api/devices/register", headers=alex, json={"token": second}).status_code == 200
    assert client.post("/api/devices/remove", headers=alex, json={"token": first}).status_code == 200
    with db.session(write=True) as session:
        notify(session, "maya", "Team update", "Open the inbox.", "/inbox")
    assert client.get("/api/notifications", headers=alex).json() == []
    calls = []

    class FakeSender:
        def send(self, token, item):
            calls.append((token, item["path"]))
            return "sent"

    dispatch(db, FakeSender())
    dispatch(db, FakeSender())
    assert calls == [(first, "/inbox")]
    assert len(client.get("/api/notifications", headers=maya).json()) == 1
