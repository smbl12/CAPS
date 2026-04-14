from __future__ import annotations

from datetime import datetime, timezone

from app.core.config import settings
from app.schemas.inference import HealthResponse, RuntimeCounters, RuntimeModels
from app.services.model_runtime import registry


def health_snapshot() -> HealthResponse:
    device = str(registry.notes.get('device', settings.DEVICE))
    return HealthResponse(
        ok=True,
        app_name=settings.APP_NAME,
        env=settings.APP_ENV,
        device=device,
        upload_dir=str(settings.upload_path),
        artifact_dir=str(settings.artifact_path),
        models=RuntimeModels(
            parser_model_id=settings.PARSER_MODEL_ID,
            detector_model_id=settings.DETECTOR_MODEL_ID,
            segmentation_model_id=settings.SEGMENTATION_MODEL_ID,
            zero_shot_model_id=settings.ZERO_SHOT_MODEL_ID,
            embedding_model_id=settings.EMBEDDING_MODEL_ID,
            enable_embeddings=settings.ENABLE_EMBEDDINGS,
            enable_zero_shot=settings.ENABLE_ZERO_SHOT,
            enable_segmentation=settings.ENABLE_SEGMENTATION,
            enable_person_pipeline=settings.ENABLE_PERSON_PIPELINE,
        ),
        counters=RuntimeCounters(
            warmups=registry.counters.warmups,
            analyze_calls=registry.counters.analyze_calls,
            parse_calls=registry.counters.parse_calls,
            batch_calls=registry.counters.batch_calls,
            errors=registry.counters.errors,
        ),
        timestamp=datetime.now(timezone.utc),
    )
