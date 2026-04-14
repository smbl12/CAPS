from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]
DEFAULT_UPLOAD_DIR = BASE_DIR / "uploads"
DEFAULT_DB_PATH = BASE_DIR / "wardrobe.db"


class Settings(BaseSettings):
    APP_NAME: str = "Wardrobe Backend"
    APP_ENV: str = "development"
    DEBUG: bool = True

    HOST: str = "0.0.0.0"
    PORT: int = 8000

    DATABASE_URL: str = f"sqlite:///{DEFAULT_DB_PATH.as_posix()}"

    SECRET_KEY: str = "change_this_to_a_long_random_secret_key"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    UPLOAD_DIR: str = str(DEFAULT_UPLOAD_DIR)
    BASE_URL: str = "http://127.0.0.1:8000"

    KMA_SERVICE_KEY: str = ""
    KMA_BASE_URL: str = "http://apis.data.go.kr/1360000/VilageFcstInfoService_2.0"
    WEATHER_CACHE_MINUTES: int = 30

    ENABLE_HUMAN_PARSING: bool = True
    HUMAN_PARSING_MODEL_ID: str = "fashn-ai/fashn-human-parser"
    UPPER_CLASSIFIER_MODEL_ID: str = "openai/clip-vit-base-patch32"

    AI_SERVER_BASE_URL: str = "http://127.0.0.1:9000"
    AI_SERVER_SHARED_SECRET: str = "change-me"
    AI_SERVER_TIMEOUT_SECONDS: int = 120
    AI_SERVER_CONNECT_TIMEOUT_SECONDS: int = 10

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @property
    def upload_path(self) -> Path:
        path = Path(self.UPLOAD_DIR).expanduser().resolve()
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def db_path(self) -> Path:
        value = self.DATABASE_URL
        if value.startswith("sqlite:///"):
            return Path(value.replace("sqlite:///", "", 1)).expanduser().resolve()
        return DEFAULT_DB_PATH.resolve()

    def public_upload_url(self, relative_path: str) -> str:
        rel = relative_path.replace('\\', '/').lstrip('/')
        return f"{self.BASE_URL.rstrip('/')}/uploads/{rel}"


@lru_cache
def get_settings() -> "Settings":
    return Settings()


settings = get_settings()
