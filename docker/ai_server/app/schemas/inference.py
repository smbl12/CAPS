from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Literal

from pydantic import BaseModel, Field, model_validator


Category = Literal['top', 'bottom', 'outer', 'dress', 'shoes', 'accessory', 'unknown']
SegmentPart = Literal['top', 'bottom', 'outer', 'dress', 'shoes', 'accessory', 'unknown']


class RuntimeModels(BaseModel):
    parser_model_id: str
    detector_model_id: str
    segmentation_model_id: str
    zero_shot_model_id: str
    embedding_model_id: str
    enable_embeddings: bool
    enable_zero_shot: bool
    enable_segmentation: bool
    enable_person_pipeline: bool


class RuntimeCounters(BaseModel):
    warmups: int = 0
    analyze_calls: int = 0
    parse_calls: int = 0
    batch_calls: int = 0
    errors: int = 0


class HealthResponse(BaseModel):
    ok: bool
    app_name: str
    env: str
    device: str
    upload_dir: str
    artifact_dir: str
    models: RuntimeModels
    counters: RuntimeCounters
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class InputImagePayload(BaseModel):
    local_path: str | None = None
    remote_url: str | None = None
    filename_hint: str | None = None

    @model_validator(mode='after')
    def _validate_source(self) -> 'InputImagePayload':
        if not self.local_path and not self.remote_url:
            raise ValueError('Provide local_path or remote_url')
        if self.local_path and self.remote_url:
            raise ValueError('Provide only one of local_path or remote_url')
        return self


class BatchInputPayload(BaseModel):
    items: list[InputImagePayload] = Field(default_factory=list)


class EmbeddingPayload(BaseModel):
    vector: list[float] = Field(default_factory=list)
    dimension: int = 0
    model_id: str | None = None


class BoundingBox(BaseModel):
    left: int
    top: int
    right: int
    bottom: int


class ColorBreakdown(BaseModel):
    dominant: str = 'unknown'
    palette: list[str] = Field(default_factory=list)
    ratios: dict[str, float] = Field(default_factory=dict)


class AttributePayload(BaseModel):
    pattern: str | None = None
    material: str | None = None
    fit: str | None = None
    sleeve_length: str | None = None
    neckline: str | None = None
    length: str | None = None
    opening_type: str | None = None


class AnalyzeClothResponse(BaseModel):
    success: bool = True
    category: Category = 'unknown'
    subcategory: str | None = None
    detail_tag: str | None = None
    color: str | None = None
    color_breakdown: ColorBreakdown | None = None
    season: str | None = None
    style_tag: str | None = None
    thickness_level: int = 3
    confidence: float = 0.0
    attributes: AttributePayload | None = None
    embedding: EmbeddingPayload | None = None
    artifact_paths: dict[str, str] = Field(default_factory=dict)
    debug: dict[str, Any] = Field(default_factory=dict)


class ParsedItem(BaseModel):
    part: SegmentPart = 'unknown'
    category: Category = 'unknown'
    subcategory: str | None = None
    detail_tag: str | None = None
    color: str | None = None
    color_breakdown: ColorBreakdown | None = None
    season: str | None = None
    style_tag: str | None = None
    thickness_level: int = 3
    confidence: float = 0.0
    attributes: AttributePayload | None = None
    crop_path: str | None = None
    crop_filename: str | None = None
    crop_width: int | None = None
    crop_height: int | None = None
    bbox: BoundingBox | None = None
    embedding: EmbeddingPayload | None = None
    artifact_paths: dict[str, str] = Field(default_factory=dict)
    debug: dict[str, Any] = Field(default_factory=dict)


class ParsePersonResponse(BaseModel):
    success: bool = True
    items: list[ParsedItem] = Field(default_factory=list)
    artifact_paths: dict[str, str] = Field(default_factory=dict)
    debug: dict[str, Any] = Field(default_factory=dict)


class AnalyzeBatchResponse(BaseModel):
    success: bool = True
    items: list[AnalyzeClothResponse] = Field(default_factory=list)
    debug: dict[str, Any] = Field(default_factory=dict)


class ParsePersonBatchResponse(BaseModel):
    success: bool = True
    items: list[ParsePersonResponse] = Field(default_factory=list)
    debug: dict[str, Any] = Field(default_factory=dict)
