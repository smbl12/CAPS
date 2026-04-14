
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.recommendation import StatsSummaryResponse
from app.services.stats_service import get_stats_summary

router = APIRouter()


@router.get("/summary", response_model=StatsSummaryResponse)
def stats_summary(
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    return get_stats_summary(db, current_user)
