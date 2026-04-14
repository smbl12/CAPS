
from datetime import datetime

from pydantic import BaseModel

from app.schemas.cloth import ClothResponse


class RecommendationItem(BaseModel):
    top: ClothResponse | None = None
    bottom: ClothResponse | None = None
    outer: ClothResponse | None = None
    shoes: ClothResponse | None = None


class RecommendationResponse(BaseModel):
    weather_summary: str
    generated_at: datetime
    recommendations: RecommendationItem


class StatsSummaryResponse(BaseModel):
    total_clothes: int
    active_clothes: int
    total_wear_logs: int
    most_worn_cloth_id: int | None = None
    category_counts: dict[str, int]
