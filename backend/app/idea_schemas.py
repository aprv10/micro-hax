from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, StringConstraints, model_validator

from .discovery_schemas import DraftResponse
from .schemas import Input

IdeaMessage = Annotated[str, StringConstraints(min_length=2, max_length=1400)]


class StartIdea(Input):
    id: UUID
    message: IdeaMessage


class ContinueIdea(Input):
    request_id: UUID
    version: int = Field(ge=1)
    message: IdeaMessage | None = None  # Older clients request drafts by omitting the message.
    action: Literal["summarize"] | None = None

    @model_validator(mode="after")
    def one_task(self):
        if self.action and self.message is not None:
            raise ValueError("Send a message or request a summary separately.")
        return self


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
    summary: bool = False


class IdeaConversation(IdeaSummary):
    turns: list[IdeaTurn]
    has_older: bool
