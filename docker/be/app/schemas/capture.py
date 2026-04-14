from datetime import datetime

from pydantic import BaseModel, Field


class CaptureItemResponse(BaseModel):
    id: int
    crop_image_url: str
    category: str | None = None
    subcategory: str | None = None
    color: str | None = None
    season: str | None = None
    style_tag: str | None = None
    thickness_level: int | None = None
    confidence_score: float | None = None
    embedding_json: str | None = None

    model_config = {"from_attributes": True}


class CaptureAnalyzeResponse(BaseModel):
    session_id: int
    original_image_url: str
    upload_type: str
    parsing_status: str
    expires_at: datetime
    items: list[CaptureItemResponse]


class CaptureItemSaveRequest(BaseModel):
    item_id: int
    name: str
    category: str | None = None
    subcategory: str | None = None
    detail_tag: str | None = None
    color: str | None = None
    season: str | None = None
    style_tag: str | None = None
    thickness_level: int | None = Field(default=None, ge=1, le=5)


class CaptureSaveSelectedRequest(BaseModel):
    selected_items: list[CaptureItemSaveRequest]
