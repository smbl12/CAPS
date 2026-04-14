
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.cloth import Cloth
from app.models.user import User
from app.models.wear_log import WearLog
from app.schemas.wear_log import WearLogCreate


def create_wear_log(db: Session, user: User, payload: WearLogCreate) -> WearLog:
    cloth = db.query(Cloth).filter(Cloth.id == payload.cloth_id, Cloth.user_id == user.id).first()
    if not cloth:
        raise HTTPException(status_code=404, detail="Cloth not found")

    log = WearLog(
        user_id=user.id,
        cloth_id=payload.cloth_id,
        worn_date=payload.worn_date,
        memo=payload.memo,
    )
    db.add(log)
    db.commit()
    db.refresh(log)
    return log


def get_wear_logs(db: Session, user: User) -> list[WearLog]:
    return (
        db.query(WearLog)
        .filter(WearLog.user_id == user.id)
        .order_by(WearLog.worn_date.desc(), WearLog.created_at.desc())
        .all()
    )
