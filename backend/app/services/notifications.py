import os

import httpx

from .common import stamp, uid

MAX_ATTEMPTS = 5


def notify(db, account, title, body, path):
    db.run("""INSERT INTO notifications(id, profile_id, title, body, path, created)
              VALUES (?, ?, ?, ?, ?, ?)""", (uid(), account, title, body, path, stamp()))


def register_device(db, account, token):
    db.run("""INSERT INTO device_tokens(token, profile_id, updated) VALUES (?, ?, ?)
              ON CONFLICT (token) DO UPDATE SET profile_id=excluded.profile_id, updated=excluded.updated""",
           (token, account, stamp()))


def unregister_device(db, account, token):
    db.run("DELETE FROM device_tokens WHERE token=? AND profile_id=?", (token, account))


class FcmSender:
    def __init__(self, credentials_file):
        from google.auth.transport.requests import Request
        from google.oauth2.service_account import Credentials

        self.credentials = Credentials.from_service_account_file(
            credentials_file, scopes=["https://www.googleapis.com/auth/firebase.messaging"])
        self.project_id = os.getenv("FORMATION_FCM_PROJECT_ID") or self.credentials.project_id
        self.request = Request()

    def send(self, token, item):
        if not self.credentials.valid:
            self.credentials.refresh(lambda *args, **kwargs: self.request(*args, **{**kwargs, "timeout": 8}))
        response = httpx.post(f"https://fcm.googleapis.com/v1/projects/{self.project_id}/messages:send",
                              headers={"Authorization": "Bearer " + self.credentials.token}, timeout=8,
                              json={"message": {"token": token, "notification": {"title": item["title"], "body": item["body"]},
                                                "data": {"path": item["path"]}, "android": {"priority": "normal",
                                                   "notification": {"tag": item["id"]}}}})
        if response.status_code == 404:
            try:
                details = response.json().get("error", {}).get("details", [])
                if any(detail.get("errorCode") == "UNREGISTERED" for detail in details):
                    return "unregistered"
            except (ValueError, AttributeError, TypeError):
                pass
        response.raise_for_status()
        return "sent"


def claim(database):
    now = stamp()
    with database.session(write=True) as db:
        lock = " FOR UPDATE SKIP LOCKED" if db.postgres else ""
        item = db.one("""SELECT * FROM notifications WHERE sent IS NULL AND retry_at<=? AND attempts<?
                         ORDER BY created, id LIMIT 1""" + lock, (now, MAX_ATTEMPTS))
        if not item:
            return None
        db.run("UPDATE notifications SET attempts=attempts+1, retry_at=? WHERE id=?", (now + 600, item["id"]))
        return {**item, "attempts": item["attempts"] + 1}


def dispatch(database, sender, maximum=10):
    for _ in range(maximum):
        item = claim(database)
        if item is None:
            return
        with database.session() as db:
            devices = db.all("SELECT token FROM device_tokens WHERE profile_id=?", (item["profile_id"],))
        retry = False
        for device in devices:
            token = device["token"]
            try:
                status = sender.send(token, item)
                if status == "unregistered":
                    with database.session(write=True) as db:
                        unregister_device(db, item["profile_id"], token)
            except Exception:
                retry = True
        with database.session(write=True) as db:
            if retry:
                db.run("UPDATE notifications SET retry_at=? WHERE id=?",
                       (stamp() + 30 * 2 ** (item["attempts"] - 1), item["id"]))
            else:
                db.run("UPDATE notifications SET sent=? WHERE id=?", (stamp(), item["id"]))
