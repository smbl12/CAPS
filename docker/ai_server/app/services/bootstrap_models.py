from __future__ import annotations

import logging

from app.core.config import settings
from app.services.model_runtime import registry

logger = logging.getLogger(__name__)


def bootstrap_runtime(force: bool = False) -> None:
    if registry.initialized and not force:
        return
    if force:
        registry.initialized = False
    registry.warmup()
    logger.info(
        'AI runtime warmed: detector=%s parser=%s clip=%s device=%s warmup_ms=%s',
        registry.detector_model_id,
        registry.parser_model_id,
        registry.zero_shot_model_id,
        registry.notes.get('device'),
        registry.last_warmup_ms,
    )


def maybe_bootstrap_on_startup() -> None:
    if settings.WARMUP_ON_STARTUP:
        bootstrap_runtime(force=True)
