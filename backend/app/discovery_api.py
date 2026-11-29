from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from .discovery_schemas import (
    Application, ApplyInput, DraftResponse, GoalInput, PersonSearch, ProjectSearch,
    RecommendationInput, Recommendations, Search, TeamPlan,
)
from .idea_schemas import ContinueIdea, IdeaConversation, IdeaList, StartIdea
from .services import applications, discovery, idea_conversations, kickoff, project_drafts, recommendations
from .team_schemas import DecisionInput


def discovery_routes(database, actor, rate_limit):
    router = APIRouter(prefix="/api", tags=["discovery and drafts"])

    @router.get("/discover/projects", response_model=ProjectSearch)
    def discover_projects(filters: Annotated[Search, Query()], account: str = Depends(actor)):
        with database.session() as db:
            return discovery.projects(db, account, filters)

    @router.get("/discover/people", response_model=PersonSearch)
    def discover_people(filters: Annotated[Search, Query()], account: str = Depends(actor)):
        with database.session() as db:
            return discovery.people(db, account, filters)

    @router.post("/discover/recommendations", response_model=Recommendations)
    def recommend_projects(data: RecommendationInput, account: str = Depends(actor)):
        rate_limit.check("project-recommendations", account, 12)
        return recommendations.recommend(database, account, data.goal)

    @router.get("/idea-conversations", response_model=IdeaList)
    def saved_ideas(page: Annotated[int, Query(ge=1, le=10000)] = 1, account: str = Depends(actor)):
        with database.session() as db:
            return idea_conversations.list_ideas(db, account, page)

    @router.post("/idea-conversations", response_model=IdeaConversation)
    def start_idea(data: StartIdea, account: str = Depends(actor)):
        rate_limit.check("idea-turn", account, 20)
        idea_id = str(data.id)
        return idea_conversations.add_turn(database, account, idea_id, idea_id, 0, data.message)

    @router.get("/idea-conversations/{idea_id}", response_model=IdeaConversation)
    def open_idea(idea_id: UUID, before: Annotated[int | None, Query(ge=2)] = None, account: str = Depends(actor)):
        with database.session() as db:
            return idea_conversations.read_idea(db, account, str(idea_id), before)

    @router.post("/idea-conversations/{idea_id}/turns", response_model=IdeaConversation)
    def continue_idea(idea_id: UUID, data: ContinueIdea, account: str = Depends(actor)):
        rate_limit.check("idea-turn", account, 20)
        return idea_conversations.add_turn(database, account, str(idea_id), str(data.request_id), data.version, data.message, data.action)

    @router.delete("/idea-conversations/{idea_id}")
    def remove_idea(idea_id: UUID, account: str = Depends(actor)):
        with database.session(write=True) as db:
            return idea_conversations.delete_idea(db, account, str(idea_id))

    @router.get("/applications", response_model=list[Application])
    def get_applications(account: str = Depends(actor)):
        with database.session() as db:
            return applications.list_for_account(db, account)

    @router.post("/projects/{project_id}/applications", response_model=Application, status_code=201)
    def submit_application(project_id: str, data: ApplyInput, account: str = Depends(actor)):
        rate_limit.check("application-submit", account, 15)
        with database.session(write=True) as db:
            return applications.apply(db, account, project_id, data)

    @router.post("/applications/{application_id}/respond", response_model=Application)
    def decide_application(application_id: str, data: DecisionInput, account: str = Depends(actor)):
        rate_limit.check("application-action", account, 30)
        with database.session(write=True) as db:
            return applications.update(db, account, application_id, data.decision)

    @router.post("/applications/{application_id}/withdraw", response_model=Application)
    def withdraw_application(application_id: str, account: str = Depends(actor)):
        rate_limit.check("application-action", account, 30)
        with database.session(write=True) as db:
            return applications.update(db, account, application_id, "withdraw")

    @router.post("/agent/interpret", response_model=DraftResponse)
    def interpret(data: GoalInput, account: str = Depends(actor)):
        rate_limit.check("idea-draft", account, 8)
        return project_drafts.draft(database, account, data.goal)

    @router.get("/projects/{project_id}/plan", response_model=TeamPlan)
    def plan(project_id: str, account: str = Depends(actor)):
        with database.session() as db:
            return kickoff.team_plan(db, account, project_id)

    return router
