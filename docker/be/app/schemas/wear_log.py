
from datetime import date, datetime

from pydantic import BaseModel


class WearLogCreate(BaseModel):
    cloth_id: int
    worn_date: date
    memo: str | None = None


class WearLogResponse(BaseModel):
    id: int
    user_id: int
    cloth_id: int
    worn_date: date
    memo: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}
