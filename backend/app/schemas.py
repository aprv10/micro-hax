from datetime import date
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, StringConstraints, model_validator

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
Identifier = Annotated[str, StringConstraints(min_length=1, max_length=80)]
Slot = Annotated[int, Field(ge=0, le=83)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class SkillInput(Input):
    name: Name
    proficiency: int = Field(ge=1, le=5)
    learning: bool = False


class ProfileInput(Input):
    name: Name
    bio: str = Field(default="", max_length=500)
    interests: str = Field(default="", max_length=200)
    preferences: str = Field(default="", max_length=300)
    discoverable: bool = True
    skills: list[SkillInput] = Field(default_factory=list, max_length=24)
    portfolio: list[HttpUrl] = Field(default_factory=list, max_length=6)
    slots: list[Slot] = Field(default_factory=list, max_length=84)

    @model_validator(mode="after")
    def unique_skills(self):
        if len({(" ".join(skill.name.casefold().split()), skill.learning) for skill in self.skills}) != len(self.skills):
            raise ValueError("List each skill once per learning or contribution goal")
        return self


class Requirement(Input):
    name: Name
    minimum: int = Field(default=3, ge=1, le=5)
    mandatory: bool = True


class RoleInput(Input):
    name: Name
    capacity: int = Field(default=1, ge=1, le=11)
    skills: list[Requirement] = Field(default_factory=list, max_length=12)

    @model_validator(mode="after")
    def unique_skills(self):
        if len({" ".join(skill.name.casefold().split()) for skill in self.skills}) != len(self.skills):
            raise ValueError("Each skill can appear once per role")
        return self


class RoleEdit(RoleInput):
    id: Identifier | None = None


def validate_role_capacity(roles, team_size):
    if sum(role.capacity for role in roles) >= team_size:
        raise ValueError("Role openings plus the project owner must fit the team size")
    if len({role.name.casefold() for role in roles}) != len(roles):
        raise ValueError("Role names must be unique")


class ProjectInput(Input):
    title: Name
    description: Annotated[str, StringConstraints(min_length=1, max_length=2000)]
    domain: Name = "General"
    team_size: int = Field(default=4, ge=2, le=12)
    min_overlap: int = Field(default=1, ge=0, le=84)
    required_slots: list[Slot] = Field(default_factory=list, max_length=84)
    deadline: date | None = None
    roles: list[RoleInput] = Field(min_length=1, max_length=11)

    @model_validator(mode="after")
    def valid_roles(self):
        validate_role_capacity(self.roles, self.team_size)
        return self


class RolesUpdate(Input):
    version: int = Field(ge=0)
    team_size: int = Field(ge=2, le=12)
    roles: list[RoleEdit] = Field(max_length=11)

    @model_validator(mode="after")
    def valid_roles(self):
        validate_role_capacity(self.roles, self.team_size)
        ids = [role.id for role in self.roles if role.id is not None]
        if len(set(ids)) != len(ids):
            raise ValueError("Each existing role must appear once")
        return self


class LoginInput(Input):
    account: Identifier


class DemoCredentials(Input):
    email: str = Field(min_length=1, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class ProfileResponse(BaseModel):
    id: str
    name: str
    bio: str
    interests: str
    preferences: str
    discoverable: bool
    onboarded: bool
    skills: list[SkillInput]
    portfolio: list[HttpUrl]
    slots: list[Slot]


class RoleResponse(BaseModel):
    id: str
    name: str
    capacity: int
    filled: int
    reserved: int
    skills: list[Requirement]


class ProjectResponse(BaseModel):
    id: str
    owner_id: str
    owner_name: str
    title: str
    description: str
    domain: str
    team_size: int
    min_overlap: int
    required_slots: list[Slot]
    deadline: date | None
    state: Literal["draft", "recruiting", "ready", "completed"]
    member_count: int
    roles: list[RoleResponse]


class MemberResponse(BaseModel):
    profile_id: str
    name: str
    role_id: str | None


class ProjectDetailResponse(ProjectResponse):
    members: list[MemberResponse]
    roles_version: int
