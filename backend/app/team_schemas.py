from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints, model_validator

from .schemas import Identifier, Input, Slot


class AssignmentInput(Input):
    profile_id: Identifier
    role_id: Identifier


class OptimizeInput(Input):
    minimum_shared_blocks: int | None = Field(default=None, ge=0, le=84)
    locked: list[AssignmentInput] = Field(default_factory=list, max_length=11)
    excluded: list[Identifier] = Field(default_factory=list, max_length=25)
    alternatives: int = Field(default=1, ge=0, le=2)

    @model_validator(mode="after")
    def valid_locks(self):
        locked = {entry.profile_id for entry in self.locked}
        if len(locked) != len(self.locked) or locked.intersection(self.excluded):
            raise ValueError("Locks must name different teammates who are not excluded")
        return self


class SkillMatch(BaseModel):
    name: str
    minimum: int
    proficiency: int


class AssignmentResponse(BaseModel):
    profile_id: str
    name: str
    role_id: str
    role: str
    required: list[SkillMatch]
    preferred: list[str]
    shared_interest: bool
    points: int


class UnfilledRole(BaseModel):
    role: str
    count: int


class TeamOption(BaseModel):
    status: Literal["optimal", "feasible", "infeasible", "unknown", "model_invalid"]
    complete: bool
    assignments: list[AssignmentResponse]
    shared_slots: list[Slot]
    unfilled: list[UnfilledRole]
    reason: str | None
    preference_points: int


class MatchResponse(BaseModel):
    candidate_count: int
    minimum_shared_blocks: int
    reserved_count: int
    options: list[TeamOption]


class InviteInput(AssignmentInput):
    message: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1200)]


class ProposalInput(Input):
    invitations: list[InviteInput] = Field(min_length=1, max_length=11)

    @model_validator(mode="after")
    def unique_candidates(self):
        if len({invite.profile_id for invite in self.invitations}) != len(self.invitations):
            raise ValueError("Invite each student once")
        return self


class InvitePreview(BaseModel):
    profile_id: str
    name: str
    role_id: str
    role: str
    message: str


class ProposalResponse(BaseModel):
    id: str
    expires: int
    invitations: list[InvitePreview]


class Invitation(BaseModel):
    id: str
    project_id: str
    project_title: str
    owner_name: str
    role_id: str
    role: str
    profile_id: str
    name: str
    message: str
    state: Literal["pending", "accepted", "declined", "cancelled"]
    created: int


class DecisionInput(Input):
    decision: Literal["accept", "decline"]


class RecruitmentFit(BaseModel):
    level: Literal[1, 2, 3, 4, 5]
    reason: str


class RecruitmentEntry(BaseModel):
    kind: Literal["application", "invitation"]
    id: str
    name: str
    role: str
    message: str
    state: Literal["pending", "accepted", "declined", "cancelled", "withdrawn", "closed"]
    created: int
    github_url: str | None
    fit: RecruitmentFit


class RecruitmentDashboard(BaseModel):
    project_title: str
    entries: list[RecruitmentEntry]
