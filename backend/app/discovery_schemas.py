from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

from .schemas import Identifier, Input, ProjectInput, ProjectResponse, SkillInput, Slot


class Search(Input):
    q: Annotated[str, StringConstraints(max_length=100)] = ""
    skill: Annotated[str, StringConstraints(max_length=80)] = ""
    proficiency: int = Field(default=1, ge=1, le=5)
    shared_blocks: int = Field(default=0, ge=0, le=84)
    sort: Literal["relevant", "recent", "name", "availability"] = "relevant"
    page: int = Field(default=1, ge=1, le=100)
    limit: int = Field(default=12, ge=1, le=30)


class DiscoveredProject(ProjectResponse):
    shared_blocks: int
    qualifying_roles: list[str]


class DiscoveredPerson(BaseModel):
    id: str
    name: str
    bio: str
    interests: str
    skills: list[SkillInput]
    shared_blocks: int


class ProjectSearch(BaseModel):
    items: list[DiscoveredProject]
    has_more: bool


class RecommendationInput(Input):
    goal: Annotated[str, StringConstraints(min_length=2, max_length=1400)] | None = None


class Recommendation(BaseModel):
    project: DiscoveredProject
    reasons: list[str]


class Recommendations(BaseModel):
    items: list[Recommendation]
    source: Literal["groq", "cache", "keywords", "profile"]
    notice: str


class PersonSearch(BaseModel):
    items: list[DiscoveredPerson]
    has_more: bool


class ApplyInput(Input):
    role_id: Identifier
    message: Annotated[str, StringConstraints(min_length=1, max_length=1200)]


class Application(BaseModel):
    id: str
    project_id: str
    project_title: str
    owner_name: str
    applicant_id: str
    applicant_name: str
    role_id: str
    role: str
    message: str
    state: Literal["pending", "accepted", "declined", "withdrawn", "closed"]
    created: int
    direction: Literal["sent", "received"]


class GoalInput(Input):
    goal: Annotated[str, StringConstraints(min_length=12, max_length=1400)]


class DraftResponse(BaseModel):
    project: ProjectInput
    source: Literal["groq", "cache", "template"]
    notice: str


class Responsibility(BaseModel):
    person: str
    role: str


class TeamPlan(BaseModel):
    responsibilities: list[Responsibility]
    shared_slots: list[Slot]
    milestones: list[str]
