from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]
DEFAULT_UPLOAD_DIR = BASE_DIR / "ai_uploads"
DEFAULT_ARTIFACT_DIR = BASE_DIR / "artifacts"
DEFAULT_MODEL_DIR = BASE_DIR / "models"


def _resolve_detector_model_name() -> str:
    preferred = [
        "yolo11x.pt",
        "yolo11l.pt",
        "yolo11m.pt",
        "yolo11s.pt",
        "yolo11n.pt",
    ]
    for name in preferred:
        if (DEFAULT_MODEL_DIR / name).exists() or (BASE_DIR / name).exists():
            return name
    return "yolo11l.pt"


class Settings(BaseSettings):
    APP_NAME: str = "Wardrobe AI Server"
    APP_ENV: Literal["development", "production", "test"] = "development"
    DEBUG: bool = True
    HOST: str = "0.0.0.0"
    PORT: int = 9000
    LOG_LEVEL: str = "INFO"

    AI_SERVER_SHARED_SECRET: str = "change-me"
    REQUIRE_SHARED_SECRET: bool = True

    UPLOAD_DIR: str = str(DEFAULT_UPLOAD_DIR)
    ARTIFACT_DIR: str = str(DEFAULT_ARTIFACT_DIR)
    MAX_UPLOAD_MB: int = 20
    ALLOW_LOCAL_PATH_INPUT: bool = True
    ALLOW_REMOTE_URL_INPUT: bool = False
    ALLOW_LOOPBACK_REMOTE_URL_INPUT: bool = False

    ENABLE_SAVE_DEBUG_ARTIFACTS: bool = True
    ENABLE_EMBEDDINGS: bool = True
    ENABLE_ZERO_SHOT: bool = True
    ENABLE_SEGMENTATION: bool = True
    ENABLE_PERSON_PIPELINE: bool = True
    ENABLE_BATCH_ENDPOINTS: bool = True
    ENABLE_DIRECT_GARMENT_HINTS: bool = True
    ALLOW_FULL_IMAGE_PERSON_FALLBACK: bool = False

    DEVICE: str = "auto"

    # IMPORTANT:
    # Match the detector file that already exists in your project.
    DETECTOR_MODEL_ID: str = _resolve_detector_model_name()

    PARSER_MODEL_ID: str = "mattmdjaga/segformer_b2_clothes"
    SEGMENTATION_MODEL_ID: str = "mattmdjaga/segformer_b2_clothes"
    ZERO_SHOT_MODEL_ID: str = "openai/clip-vit-base-patch32"
    EMBEDDING_MODEL_ID: str = "openai/clip-vit-base-patch32"

    YOLO_CONFIDENCE: float = 0.18
    YOLO_IOU: float = 0.45
    YOLO_MAX_DETECTIONS: int = 30
    PERSON_CLASS_NAMES: str = "person"
    DIRECT_GARMENT_CLASS_NAMES: str = "top,shirt,t-shirt,tshirt,blouse,hoodie,sweater,sweatshirt,tank top,outer,coat,jacket,cardigan,blazer,windbreaker,bottom,pants,trousers,jeans,shorts,skirt,leggings,dress,shoe,shoes,sneaker,sneakers,boot,boots,heel,heels,sandals,bag,handbag,backpack,hat,cap,beanie,belt,scarf,sock,socks"

    PARSER_MIN_PIXELS: int = 64
    PERSON_MAX_INSTANCES: int = 2
    MIN_REGION_SIDE: int = 16
    DIRECT_HINT_MIN_SCORE: float = 0.16
    DIRECT_HINT_IOU_THRESHOLD: float = 0.35
    DRESS_DOMINANCE_IOU: float = 0.55

    REQUEST_TIMEOUT_SECONDS: int = 120
    WARMUP_ON_STARTUP: bool = False
    MAX_BATCH_SIZE: int = 8
    JPEG_QUALITY: int = 95
    THUMBNAIL_SIZE: int = 512
    CLASSIFIER_TOPK: int = 10

    ENABLE_GRABCUT_REFINEMENT: bool = True
    GRABCUT_ITERATIONS: int = 2
    GRABCUT_MIN_PIXELS: int = 400
    MATTING_SMOOTH_RADIUS: int = 3

    BACKGROUND_BORDER_WIDTH_RATIO: float = 0.035
    BACKGROUND_COLOR_DISTANCE: int = 34
    EDGE_FEATHER_RADIUS: int = 2

    ENABLE_SAM_REFINEMENT: bool = True
    SAM_MODEL_TYPE: str = "vit_b"

    # IMPORTANT:
    # This path is inside your ai_server project.
    SAM_CHECKPOINT_PATH: str = str(DEFAULT_MODEL_DIR / "sam_vit_b_01ec64.pth")

    SAM_POINTS_PER_PART: int = 14
    SAM_NEGATIVE_RING_WIDTH: int = 12
    SAM_MIN_MASK_AREA: int = 128
    SAM_RETRY_EXPAND_RATIO: float = 0.16
    SAM_MIN_FILL_RATIO: float = 0.015
    SAM_MAX_FILL_RATIO: float = 0.95
    SAM_MIN_IOU_WITH_INIT: float = 0.10

    ENABLE_CONDITIONAL_MASK_ROUTING: bool = True
    ENABLE_WAIST_SPLIT: bool = True
    WAIST_SPLIT_SEARCH_TOP_RATIO: float = 0.34
    WAIST_SPLIT_SEARCH_BOTTOM_RATIO: float = 0.66
    WAIST_SPLIT_OVERLAP_RATIO: float = 0.12
    WAIST_SPLIT_MIN_PART_AREA: int = 400
    WAIST_SPLIT_MIN_GARMENT_PIXELS: int = 900
    MASK_FAIL_FALLBACK_TO_GARMENT_UNION: bool = True

    COLOR_SIMILARITY_MERGED_DISTANCE: float = 22.0
    COLOR_SIMILARITY_MIN_PIXELS: int = 300
    WAIST_SPLIT_GRADIENT_KERNEL: int = 9
    WAIST_SPLIT_VALLEY_WEIGHT: float = 0.65
    WAIST_SPLIT_GRADIENT_WEIGHT: float = 0.35

    CLASSIFIER_SECOND_PASS_THRESHOLD: float = 0.52
    CLASSIFIER_MARGIN_THRESHOLD: float = 0.08

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    @field_validator("UPLOAD_DIR", "ARTIFACT_DIR", "SAM_CHECKPOINT_PATH")
    @classmethod
    def _normalize_dirs(cls, value: str) -> str:
        return str(Path(value).expanduser().resolve())

    @property
    def upload_path(self) -> Path:
        path = Path(self.UPLOAD_DIR)
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def artifact_path(self) -> Path:
        path = Path(self.ARTIFACT_DIR)
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def person_class_names(self) -> set[str]:
        return {x.strip().lower() for x in self.PERSON_CLASS_NAMES.split(",") if x.strip()}

    @property
    def direct_garment_class_names(self) -> set[str]:
        return {x.strip().lower() for x in self.DIRECT_GARMENT_CLASS_NAMES.split(",") if x.strip()}


@lru_cache
def get_settings() -> "Settings":
    return Settings()


settings = get_settings()
