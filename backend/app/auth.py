import os
import secrets
import threading
from collections import defaultdict, deque
from time import monotonic

import httpx
import jwt

from .services.common import fail, stamp
from .demo import accounts

DEMO_NEW_PREFIX = "demo-student-"
DEMO_NEW_NAME = "New student"
DEMO_EMAIL = "maya@formation.example"
# Public credentials for the synthetic local account.
DEMO_PASSWORD = "FormationDemo26!"


class Auth:
    def __init__(self):
        self.demo = os.getenv("FORMATION_DEMO", "0") == "1"
        self.accounts = accounts() if self.demo else {}
        self.secret = os.getenv("FORMATION_DEMO_SECRET") or secrets.token_urlsafe(48)
        self.supabase = os.getenv("SUPABASE_URL", "").rstrip("/")

    def demo_token(self, account):
        if account not in self.accounts:
            fail(404, "Demo account unavailable.")
        return self._sign_demo(account)

    def demo_password_token(self, email, password):
        if not self.demo:
            fail(404, "Demo account unavailable.")
        if email.casefold() != DEMO_EMAIL or password != DEMO_PASSWORD:
            fail(401, "Check the demo email and password and try again.")
        return self.demo_token("maya")

    def demo_onboarding_token(self, account):
        if not self.demo or not account.startswith(DEMO_NEW_PREFIX):
            fail(404, "Demo account unavailable.")
        return self._sign_demo(account)

    def _sign_demo(self, account):
        return jwt.encode({"sub": account, "iss": "formation-demo", "exp": stamp() + 86400}, self.secret,
                          algorithm="HS256")

    def identity(self, token):
        if self.demo:
            try:
                claims = jwt.decode(token, self.secret, algorithms=["HS256"], issuer="formation-demo",
                                    options={"require": ["exp", "sub", "iss"]})
                account = claims["sub"]
                return account, DEMO_NEW_NAME if account.startswith(DEMO_NEW_PREFIX) else self.accounts[account]
            except (jwt.PyJWTError, KeyError):
                pass
        if not self.supabase:
            fail(401, "Sign in to continue.")
        # Supabase validates the token against the configured project, including legacy signing keys.
        try:
            response = httpx.get(self.supabase + "/auth/v1/user", headers={
                "Authorization": f"Bearer {token}",
                "apikey": os.getenv("SUPABASE_PUBLIC_KEY", ""),
            }, timeout=5)
            if response.status_code in (400, 401, 403):
                fail(401, "Your session has ended. Sign in again.")
            response.raise_for_status()
            user = response.json()
            if not user.get("id"):
                fail(401, "Sign in to continue.")
            metadata = user.get("user_metadata") or {}
            name = str(metadata.get("full_name") or "New member").strip()[:80] or "New member"
            return user["id"], name
        except (httpx.HTTPError, ValueError):
            fail(503, "Sign-in verification is temporarily unavailable.")


class RateLimit:
    def __init__(self):
        self.hits = defaultdict(deque)
        self.lock = threading.Lock()
        self.last_cleanup = 0.0

    def check(self, action, account, limit, interval=60):
        now = monotonic()
        with self.lock:
            if now - self.last_cleanup > 60:
                self.hits = defaultdict(deque, {
                    key: hits for key, hits in self.hits.items() if hits and now - hits[-1] < 60
                })
                self.last_cleanup = now
            hits = self.hits[(action, account)]
            while hits and now - hits[0] >= interval:
                hits.popleft()
            if len(hits) >= limit:
                fail(429, "Too many requests. Try again shortly.")
            hits.append(now)
