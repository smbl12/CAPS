from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from threading import RLock
from time import perf_counter
from typing import Any

from app.core.config import settings


@dataclass
class RuntimeCountersState:
    warmups: int = 0
    analyze_calls: int = 0
    parse_calls: int = 0
    batch_calls: int = 0
    errors: int = 0


@dataclass
class ModelRegistry:
    parser_model_id: str = settings.PARSER_MODEL_ID
    detector_model_id: str = settings.DETECTOR_MODEL_ID
    segmentation_model_id: str = settings.SEGMENTATION_MODEL_ID
    zero_shot_model_id: str = settings.ZERO_SHOT_MODEL_ID
    embedding_model_id: str = settings.EMBEDDING_MODEL_ID
    initialized: bool = False
    last_warmup_ms: float | None = None
    counters: RuntimeCountersState = field(default_factory=RuntimeCountersState)
    notes: dict[str, Any] = field(default_factory=dict)
    detector_model: Any | None = None
    parser_processor: Any | None = None
    parser_model: Any | None = None
    segmentation_processor: Any | None = None
    segmentation_model: Any | None = None
    clip_processor: Any | None = None
    clip_model: Any | None = None
    zero_shot_processor: Any | None = None
    zero_shot_model: Any | None = None
    embedding_processor: Any | None = None
    embedding_model: Any | None = None
    sam_model: Any | None = None
    sam_predictor: Any | None = None
    torch: Any | None = None
    torch_device: Any | None = None
    _lock: RLock = field(default_factory=RLock)

    def _ensure_base_runtime(self) -> None:
        if self.torch is not None and self.torch_device is not None:
            return
        import torch

        if settings.DEVICE == "auto":
            device_name = "cuda" if torch.cuda.is_available() else "cpu"
        else:
            device_name = settings.DEVICE

        self.torch = torch
        self.torch_device = torch.device(device_name)
        self.notes["device"] = device_name
        self.notes["batch_enabled"] = settings.ENABLE_BATCH_ENDPOINTS

    def ensure_detector_ready(self) -> None:
        with self._lock:
            self._ensure_base_runtime()
            if self.detector_model is not None:
                return
            started = perf_counter()
            from ultralytics import YOLO

            detector_candidates = []
            detector_name = settings.DETECTOR_MODEL_ID
            if detector_name:
                detector_candidates.append(Path(detector_name))
                detector_candidates.append(Path(settings.SAM_CHECKPOINT_PATH).resolve().parent / detector_name)
                detector_candidates.append(Path(__file__).resolve().parents[2] / "models" / detector_name)

            detector_path = next((candidate for candidate in detector_candidates if candidate.exists()), None)
            detector_source = str(detector_path if detector_path is not None else detector_name)

            self.detector_model = YOLO(detector_source)
            self.initialized = True
            self.notes["detector_model_class"] = type(self.detector_model).__name__
            self.notes["detector_model_source"] = detector_source
            self.last_warmup_ms = round((perf_counter() - started) * 1000, 3)
            self.counters.warmups += 1

    def ensure_segmentation_ready(self) -> None:
        with self._lock:
            self._ensure_base_runtime()
            if self.segmentation_model is not None and self.segmentation_processor is not None:
                return
            started = perf_counter()
            from transformers import AutoImageProcessor, AutoModelForSemanticSegmentation

            if self.parser_model is None or self.parser_processor is None:
                self.parser_processor = AutoImageProcessor.from_pretrained(settings.PARSER_MODEL_ID)
                self.parser_model = AutoModelForSemanticSegmentation.from_pretrained(settings.PARSER_MODEL_ID)
                self.parser_model.to(self.torch_device)
                self.parser_model.eval()
                self.notes["parser_model_class"] = type(self.parser_model).__name__

            if settings.SEGMENTATION_MODEL_ID == settings.PARSER_MODEL_ID:
                self.segmentation_processor = self.parser_processor
                self.segmentation_model = self.parser_model
            else:
                self.segmentation_processor = AutoImageProcessor.from_pretrained(settings.SEGMENTATION_MODEL_ID)
                self.segmentation_model = AutoModelForSemanticSegmentation.from_pretrained(settings.SEGMENTATION_MODEL_ID)
                self.segmentation_model.to(self.torch_device)
                self.segmentation_model.eval()
            self.initialized = True
            self.notes["segmentation_model_class"] = type(self.segmentation_model).__name__
            self.last_warmup_ms = round((perf_counter() - started) * 1000, 3)
            self.counters.warmups += 1

    def ensure_zero_shot_ready(self) -> None:
        with self._lock:
            self._ensure_base_runtime()
            if self.zero_shot_model is not None and self.zero_shot_processor is not None:
                return
            started = perf_counter()
            from transformers import CLIPModel, CLIPProcessor

            if self.clip_model is None or self.clip_processor is None:
                self.clip_processor = CLIPProcessor.from_pretrained(settings.ZERO_SHOT_MODEL_ID)
                self.clip_model = CLIPModel.from_pretrained(settings.ZERO_SHOT_MODEL_ID)
                self.clip_model.to(self.torch_device)
                self.clip_model.eval()
                self.notes["clip_model_class"] = type(self.clip_model).__name__

            self.zero_shot_processor = self.clip_processor
            self.zero_shot_model = self.clip_model
            self.initialized = True
            self.last_warmup_ms = round((perf_counter() - started) * 1000, 3)
            self.counters.warmups += 1

    def ensure_embedding_ready(self) -> None:
        with self._lock:
            self._ensure_base_runtime()
            if self.embedding_model is not None and self.embedding_processor is not None:
                return
            started = perf_counter()
            from transformers import CLIPModel, CLIPProcessor

            if settings.EMBEDDING_MODEL_ID == settings.ZERO_SHOT_MODEL_ID:
                self.ensure_zero_shot_ready()
                self.embedding_processor = self.zero_shot_processor
                self.embedding_model = self.zero_shot_model
            else:
                self.embedding_processor = CLIPProcessor.from_pretrained(settings.EMBEDDING_MODEL_ID)
                self.embedding_model = CLIPModel.from_pretrained(settings.EMBEDDING_MODEL_ID)
                self.embedding_model.to(self.torch_device)
                self.embedding_model.eval()
            self.initialized = True
            self.notes["embedding_model_class"] = type(self.embedding_model).__name__
            self.last_warmup_ms = round((perf_counter() - started) * 1000, 3)
            self.counters.warmups += 1

    def warmup(self) -> None:
        with self._lock:
            self._ensure_base_runtime()
        if settings.ENABLE_PERSON_PIPELINE or settings.ENABLE_DIRECT_GARMENT_HINTS:
            self.ensure_detector_ready()
        if settings.ENABLE_SEGMENTATION and settings.ENABLE_PERSON_PIPELINE:
            self.ensure_segmentation_ready()
        if settings.ENABLE_ZERO_SHOT:
            self.ensure_zero_shot_ready()
        if settings.ENABLE_EMBEDDINGS:
            self.ensure_embedding_ready()

    def ensure_ready(self) -> None:
        self.warmup()

    def ensure_sam_ready(self) -> None:
        with self._lock:
            self._ensure_base_runtime()
            if self.sam_predictor is not None:
                return
            started = perf_counter()
            try:
                from segment_anything import SamPredictor, sam_model_registry
            except Exception as exc:
                self.notes["sam_error"] = f"import_failed: {exc}"
                raise RuntimeError("segment-anything is not installed") from exc

            checkpoint_candidates = [
                Path(settings.SAM_CHECKPOINT_PATH),
                Path(__file__).resolve().parents[2] / "models" / Path(settings.SAM_CHECKPOINT_PATH).name,
                Path(__file__).resolve().parents[2] / Path(settings.SAM_CHECKPOINT_PATH).name,
            ]
            checkpoint_path = next((candidate.resolve() for candidate in checkpoint_candidates if candidate.exists()), None)
            if checkpoint_path is None:
                searched = ", ".join(str(path) for path in checkpoint_candidates)
                raise RuntimeError(
                    "SAM checkpoint not found. Searched: " + searched + ". "
                    "Place the weight file in ai_server/models or override SAM_CHECKPOINT_PATH in .env"
                )

            sam = sam_model_registry[settings.SAM_MODEL_TYPE](checkpoint=str(checkpoint_path))
            sam.to(device=self.torch_device)
            sam.eval()
            self.sam_model = sam
            self.sam_predictor = SamPredictor(sam)
            self.initialized = True
            self.notes["sam_model_class"] = type(sam).__name__
            self.notes["sam_model_type"] = settings.SAM_MODEL_TYPE
            self.notes["sam_checkpoint_path"] = str(checkpoint_path)
            self.last_warmup_ms = round((perf_counter() - started) * 1000, 3)
            self.counters.warmups += 1


registry = ModelRegistry()
