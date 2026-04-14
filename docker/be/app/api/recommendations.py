from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_user, get_db_session
from app.models.user import User
from app.schemas.recommendation import RecommendationResponse
from app.services.recommendation_service import get_today_recommendation
from app.services.weather_service import get_current_weather

router = APIRouter()


@router.get("/today", response_model=RecommendationResponse)
def today_recommendation(
    lat: float = Query(..., description="Latitude"),
    lon: float = Query(..., description="Longitude"),
    db: Session = Depends(get_db_session),
    current_user: User = Depends(get_current_user),
):
    weather = get_current_weather(db, lat=lat, lon=lon)
    return get_today_recommendation(db, current_user, weather)
