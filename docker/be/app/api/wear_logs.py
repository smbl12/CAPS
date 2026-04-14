
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.wear_log import WearLogCreate, WearLogResponse
from app.services.wear_log_service import create_wear_log, get_wear_logs

router = APIRouter()


@router.post("", response_model=WearLogResponse)
def create_wear_log_api(
    payload: WearLogCreate,
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    return create_wear_log(db, current_user, payload)


@router.get("", response_model=list[WearLogResponse])
def list_wear_logs(
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    return get_wear_logs(db, current_user)
