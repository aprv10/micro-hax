from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints

from .discovery_schemas import DraftResponse
from .schemas import Input

IdeaMessage = Annotated[str, StringConstraints(min_length=2, max_length=1400)]


class StartIdea(Input):
    id: UUID
    message: IdeaMessage


class ContinueIdea(Input):
    request_id: UUID
    version: int = Field(ge=1)
    message: IdeaMessage | None = None  # A message-free turn explicitly requests a draft.


class IdeaSummary(BaseModel):
    id: str
    title: str
    updated: int
    version: int


class IdeaList(BaseModel):
    items: list[IdeaSummary]
    has_more: bool


class IdeaMatch(BaseModel):
    id: str
    title: str
    open_roles: int
    reason: str


class IdeaTurn(BaseModel):
    position: int
    message: str | None
    feedback: str
    source: Literal["groq", "basic"]
    matches: list[IdeaMatch]
    draft: DraftResponse | None = None


class IdeaConversation(IdeaSummary):
    turns: list[IdeaTurn]
    has_older: bool
