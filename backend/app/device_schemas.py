from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from .schemas import Identifier, Input, Requirement


class CreateJoinCode(Input):
    role_id: Identifier
    minutes: int = Field(ge=1, le=1440, default=30)


class JoinCode(Input):
    code: Annotated[str, StringConstraints(min_length=43, max_length=43, pattern=r"^[A-Za-z0-9_-]{43}$")]


class JoinConfirmation(JoinCode):
    project_id: Identifier
    role_id: Identifier


class JoinGrant(BaseModel):
    id: str
    role_id: str
    role: str
    created: int
    expires: int
    state: Literal["active", "revoked", "expired", "used"]


class IssuedJoinGrant(JoinGrant):
    code: str


class JoinDetails(BaseModel):
    project_id: str
    title: str
    description: str
    owner_name: str
    role_id: str
    role: str
    skills: list[Requirement]
    expires: int
    joined: bool
    blocked: str | None = None


class DeviceToken(Input):
    token: Annotated[str, StringConstraints(min_length=20, max_length=1024, pattern=r"^[A-Za-z0-9_:\-]+$")]


class NotificationResponse(BaseModel):
    id: str
    title: str
    body: str
    path: str
    created: int
