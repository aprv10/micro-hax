from fastapi import APIRouter, Depends

from .services import invitations, recruitment, team_matching
from .team_schemas import (
    DecisionInput, Invitation, MatchResponse, OptimizeInput, ProposalInput, ProposalResponse, RecruitmentDashboard,
)


def team_routes(database, actor, rate_limit):
    router = APIRouter(prefix="/api", tags=["team formation"])

    @router.get("/projects/{project_id}/recruitment", response_model=RecruitmentDashboard)
    def project_recruitment(project_id: str, account: str = Depends(actor)):
        with database.session() as db:
            return recruitment.dashboard(db, account, project_id)

    @router.post("/projects/{project_id}/optimize", response_model=MatchResponse)
    def optimize_team(project_id: str, data: OptimizeInput, account: str = Depends(actor)):
        rate_limit.check("team-match", account, 15)
        with database.session() as db:
            args, reserved = team_matching.load_match(db, account, project_id, data)
        return team_matching.suggest_team(args, reserved)

    @router.get("/projects/{project_id}/invitations", response_model=list[Invitation])
    def sent_invitations(project_id: str, account: str = Depends(actor)):
        with database.session() as db:
            return invitations.project_history(db, account, project_id)

    @router.post("/projects/{project_id}/proposals", response_model=ProposalResponse)
    def prepare_invitations(project_id: str, data: ProposalInput, account: str = Depends(actor)):
        rate_limit.check("invite-prepare", account, 20)
        with database.session(write=True) as db:
            return invitations.prepare(db, account, project_id, data)

    @router.post("/proposals/{proposal_id}/approve", response_model=list[Invitation])
    def approve_invitations(proposal_id: str, account: str = Depends(actor)):
        rate_limit.check("invite-approve", account, 20)
        with database.session(write=True) as db:
            return invitations.approve(db, account, proposal_id)

    @router.get("/inbox", response_model=list[Invitation])
    def invitation_inbox(account: str = Depends(actor)):
        with database.session() as db:
            return invitations.inbox(db, account)

    @router.post("/invitations/{invite_id}/respond", response_model=Invitation)
    def respond_to_invitation(invite_id: str, data: DecisionInput, account: str = Depends(actor)):
        rate_limit.check("invite-decision", account, 30)
        with database.session(write=True) as db:
            return invitations.respond(db, account, invite_id, data.decision)

    @router.post("/invitations/{invite_id}/cancel", response_model=Invitation)
    def cancel_invitation(invite_id: str, account: str = Depends(actor)):
        rate_limit.check("invite-decision", account, 30)
        with database.session(write=True) as db:
            return invitations.cancel(db, account, invite_id)

    return router
