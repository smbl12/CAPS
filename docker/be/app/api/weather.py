from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_db_session
from app.schemas.weather import WeatherResponse
from app.services.weather_service import get_current_weather

router = APIRouter()


@router.get("/current", response_model=WeatherResponse)
def read_current_weather(
    lat: float = Query(..., description="Latitude"),
    lon: float = Query(..., description="Longitude"),
    db: Session = Depends(get_db_session),
):
    return get_current_weather(db, lat=lat, lon=lon)
