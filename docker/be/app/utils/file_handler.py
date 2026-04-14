
import uuid
from pathlib import Path

from fastapi import UploadFile

from app.core.config import settings


ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


def save_upload_file(file: UploadFile) -> str:
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError("Unsupported file type")

    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)

    filename = f"{uuid.uuid4().hex}{ext}"
    save_path = upload_dir / filename

    with open(save_path, "wb") as f:
        f.write(file.file.read())

    return f"{settings.BASE_URL}/uploads/{filename}"
