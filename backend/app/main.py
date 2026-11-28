import os
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from .auth import Auth, DEMO_NEW_NAME, DEMO_NEW_PREFIX, RateLimit
from .db import Database
from .demo import seed_demo
from .schemas import LoginInput, ProfileInput, ProfileResponse, ProjectDetailResponse, ProjectInput, ProjectResponse, RolesUpdate
from .services.common import fail, uid
from .services.profiles import profile, replace_profile
from .services.projects import create_project, get_project, list_projects
from .services.role_editing import update_roles
from .team_api import team_routes

bearer = HTTPBearer(auto_error=False)


def create_app(database=None):
    database = database or Database()
    auth = Auth()
    rate_limit = RateLimit()

    @asynccontextmanager
    async def lifespan(app):
        database.migrate()
        if auth.demo:
            with database.session(write=True) as db:
                seed_demo(db)
        yield

    api = FastAPI(title="Formation API", version="0.1.0", lifespan=lifespan)
    api.add_middleware(
        CORSMiddleware,
        allow_origins=[origin.strip() for origin in os.getenv(
            "FORMATION_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173,https://localhost"
        ).split(",") if origin.strip()],
        allow_methods=["GET", "POST", "PUT"],
        allow_headers=["Authorization", "Content-Type"],
    )

    def actor(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]):
        if not credentials:
            fail(401, "Sign in to continue.")
        account, name = auth.identity(credentials.credentials)
        with database.session() as db:
            existing = db.one("SELECT id FROM profiles WHERE id=?", (account,))
        if not existing:
            with database.session(write=True) as db:
                db.run("INSERT INTO profiles (id, name) VALUES (?, ?) ON CONFLICT (id) DO NOTHING", (account, name))
        return account

    @api.get("/api/health")
    def health():
        with database.session() as db:
            db.one("SELECT 1")
        return {"status": "ok"}

    @api.get("/api/demo/accounts")
    def demo_accounts():
        return {"accounts": [{"id": key, "name": value} for key, value in auth.accounts.items()]}

    @api.post("/api/demo/login")
    def demo_login(data: LoginInput, request: Request):
        rate_limit.check("login", request.client.host if request.client else "unknown", 20)
        return {"access_token": auth.demo_token(data.account)}

    @api.post("/api/demo/onboarding")
    def demo_onboarding(request: Request):
        rate_limit.check("demo-onboarding", request.client.host if request.client else "unknown", 10)
        account = DEMO_NEW_PREFIX + uid()
        token = auth.demo_onboarding_token(account)
        with database.session(write=True) as db:
            db.run("INSERT INTO profiles (id, name, discoverable) VALUES (?, ?, 0)", (account, DEMO_NEW_NAME))
        return {"access_token": token}

    @api.get("/api/profile", response_model=ProfileResponse)
    def get_profile(account: str = Depends(actor)):
        with database.session() as db:
            return profile(db, account)

    @api.put("/api/profile", response_model=ProfileResponse)
    def save_profile(data: ProfileInput, account: str = Depends(actor)):
        rate_limit.check("profile", account, 30)
        with database.session(write=True) as db:
            return replace_profile(db, account, data)

    @api.get("/api/projects", response_model=list[ProjectResponse])
    def projects(mine: bool = False, account: str = Depends(actor)):
        with database.session() as db:
            return list_projects(db, account, mine)

    @api.post("/api/projects", response_model=ProjectDetailResponse, status_code=201)
    def new_project(data: ProjectInput, account: str = Depends(actor)):
        rate_limit.check("create-project", account, 15)
        with database.session(write=True) as db:
            if not db.one("SELECT onboarded FROM profiles WHERE id=?", (account,))["onboarded"]:
                fail(409, "Finish setting up your profile before creating a project.")
            return create_project(db, account, data)

    @api.get("/api/projects/{project_id}", response_model=ProjectDetailResponse)
    def project_detail(project_id: str, account: str = Depends(actor)):
        with database.session() as db:
            return get_project(db, account, project_id)

    @api.put("/api/projects/{project_id}/roles", response_model=ProjectDetailResponse)
    def save_roles(project_id: str, data: RolesUpdate, account: str = Depends(actor)):
        rate_limit.check("roles-edit", account, 30)
        with database.session(write=True) as db:
            return update_roles(db, account, project_id, data)

    api.include_router(team_routes(database, actor, rate_limit))
    return api


app = create_app()
