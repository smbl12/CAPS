from datetime import datetime

from pydantic import BaseModel, Field


class ClothAnalyzeResponse(BaseModel):
    image_url: str
    predicted_category: str | None = None
    predicted_subcategory: str | None = None
    predicted_detail_tag: str | None = None
    predicted_color: str | None = None
    predicted_season: str | None = None
    predicted_style_tag: str | None = None


class ClothCreate(BaseModel):
    name: str
    image_url: str | None = None
    crop_image_url: str | None = None
    category: str | None = None
    subcategory: str | None = None
    detail_tag: str | None = None
    color: str | None = None
    season: str | None = None
    style_tag: str | None = None
    thickness_level: int | None = Field(default=None, ge=1, le=5)
    predicted_category: str | None = None
    predicted_subcategory: str | None = None
    predicted_detail_tag: str | None = None
    predicted_color: str | None = None
    predicted_season: str | None = None
    predicted_style_tag: str | None = None
    embedding_json: str | None = None


class ClothUpdate(BaseModel):
    name: str | None = None
    image_url: str | None = None
    crop_image_url: str | None = None
    category: str | None = None
    subcategory: str | None = None
    detail_tag: str | None = None
    color: str | None = None
    season: str | None = None
    style_tag: str | None = None
    thickness_level: int | None = Field(default=None, ge=1, le=5)
    is_active: bool | None = None
    predicted_category: str | None = None
    predicted_subcategory: str | None = None
    predicted_detail_tag: str | None = None
    predicted_color: str | None = None
    predicted_season: str | None = None
    predicted_style_tag: str | None = None
    embedding_json: str | None = None


class ClothResponse(BaseModel):
    id: int
    user_id: int
    name: str
    image_url: str | None = None
    crop_image_url: str | None = None
    category: str | None = None
    subcategory: str | None = None
    detail_tag: str | None = None
    color: str | None = None
    season: str | None = None
    style_tag: str | None = None
    thickness_level: int | None = None
    is_active: bool
    predicted_category: str | None = None
    predicted_subcategory: str | None = None
    predicted_detail_tag: str | None = None
    predicted_color: str | None = None
    predicted_season: str | None = None
    predicted_style_tag: str | None = None
    embedding_json: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
