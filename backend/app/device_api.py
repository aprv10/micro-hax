from fastapi import APIRouter, Depends

from .device_schemas import CreateJoinCode, DeviceToken, IssuedJoinGrant, JoinCode, JoinConfirmation, JoinDetails, JoinGrant, NotificationResponse
from .services import notifications, qr_join


def device_routes(database, actor, rate_limit):
    router = APIRouter(prefix="/api", tags=["QR joining and device updates"])

    @router.get("/projects/{project_id}/join-tokens", response_model=list[JoinGrant])
    def grants(project_id: str, account: str = Depends(actor)):
        with database.session() as db:
            return qr_join.grants(db, account, project_id)

    @router.post("/projects/{project_id}/join-tokens", response_model=IssuedJoinGrant, status_code=201)
    def create_token(project_id: str, data: CreateJoinCode, account: str = Depends(actor)):
        rate_limit.check("qr-issue", account, 15)
        with database.session(write=True) as db:
            return qr_join.issue(db, account, project_id, data)

    @router.post("/projects/{project_id}/join-tokens/{grant_id}/revoke", response_model=JoinGrant)
    def revoke_token(project_id: str, grant_id: str, account: str = Depends(actor)):
        rate_limit.check("qr-revoke", account, 30)
        with database.session(write=True) as db:
            return qr_join.revoke(db, account, project_id, grant_id)

    @router.post("/join/preview", response_model=JoinDetails)
    def review(data: JoinCode, account: str = Depends(actor)):
        rate_limit.check("qr-inspect", account, 30)
        with database.session() as db:
            return qr_join.preview(db, account, data.code)

    @router.post("/join/confirm", response_model=JoinDetails)
    def confirm(data: JoinConfirmation, account: str = Depends(actor)):
        rate_limit.check("qr-accept", account, 15)
        with database.session(write=True) as db:
            return qr_join.confirm(db, account, data)

    @router.get("/notifications", response_model=list[NotificationResponse])
    def feed(account: str = Depends(actor)):
        with database.session() as db:
            return db.all("""SELECT id, title, body, path, created FROM notifications WHERE profile_id=?
                             ORDER BY created DESC, id LIMIT 50""", (account,))

    @router.post("/devices/register")
    def register(data: DeviceToken, account: str = Depends(actor)):
        rate_limit.check("device-register", account, 10)
        with database.session(write=True) as db:
            notifications.register_device(db, account, data.token)
        return {"registered": True}

    @router.post("/devices/remove")
    def remove(data: DeviceToken, account: str = Depends(actor)):
        rate_limit.check("device-remove", account, 10)
        with database.session(write=True) as db:
            notifications.unregister_device(db, account, data.token)
        return {"registered": False}

    return router
