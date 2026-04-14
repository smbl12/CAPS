from __future__ import annotations

import io
import mimetypes
import shutil
import socket
import uuid
from pathlib import Path
from urllib.parse import urlparse

import httpx
from fastapi import HTTPException, UploadFile, status
from PIL import Image

from app.core.config import settings
from app.schemas.inference import InputImagePayload


ALLOWED_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.webp'}
ALLOWED_MIME_PREFIXES = ('image/',)
_CHUNK_SIZE = 1024 * 1024


def _ensure_valid_extension(filename: str | None) -> str:
    ext = Path(filename or '').suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Unsupported file extension')
    return ext


def _check_upload_size(upload: UploadFile) -> None:
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    upload.file.seek(0)
    total = 0
    while True:
        chunk = upload.file.read(_CHUNK_SIZE)
        if not chunk:
            break
        total += len(chunk)
        if total > max_bytes:
            upload.file.seek(0)
            raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail='Upload too large')
    upload.file.seek(0)
    if total == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Empty upload')


def save_upload(upload: UploadFile, prefix: str) -> Path:
    if upload.content_type and not upload.content_type.startswith(ALLOWED_MIME_PREFIXES):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Invalid content type')
    ext = _ensure_valid_extension(upload.filename)
    _check_upload_size(upload)
    output = settings.upload_path / f'{prefix}_{uuid.uuid4().hex}{ext}'
    with output.open('wb') as fp:
        shutil.copyfileobj(upload.file, fp)
    upload.file.seek(0)
    return output.resolve()


def _host_is_loopback(hostname: str) -> bool:
    if hostname in {'localhost', '127.0.0.1', '::1'}:
        return True
    try:
        infos = socket.getaddrinfo(hostname, None)
    except socket.gaierror:
        return False
    for info in infos:
        ip = info[4][0]
        if ip.startswith('127.') or ip == '::1':
            return True
    return False


def read_payload_path(payload: InputImagePayload) -> Path:
    if payload.local_path:
        path = Path(payload.local_path).expanduser().resolve()
        if not settings.ALLOW_LOCAL_PATH_INPUT:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Local path input disabled')
        if not path.exists() or not path.is_file():
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail='Local file not found')
        return path
    if payload.remote_url:
        if not settings.ALLOW_REMOTE_URL_INPUT:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Remote URL input disabled')
        return download_remote_image(payload.remote_url)
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Provide local_path or remote_url')


def download_remote_image(url: str) -> Path:
    parsed = urlparse(url)
    if parsed.scheme not in {'http', 'https'}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Unsupported URL scheme')
    if parsed.hostname and _host_is_loopback(parsed.hostname) and not settings.ALLOW_LOOPBACK_REMOTE_URL:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail='Loopback remote URL blocked')
    timeout = httpx.Timeout(settings.REQUEST_TIMEOUT_SECONDS)
    with httpx.Client(timeout=timeout, follow_redirects=True) as client:
        response = client.get(url)
        response.raise_for_status()
        content_type = response.headers.get('content-type', '')
        if not content_type.startswith(ALLOWED_MIME_PREFIXES):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail='Remote content is not an image')
        max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
        if len(response.content) > max_bytes:
            raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail='Remote image too large')
        ext = mimetypes.guess_extension(content_type.split(';')[0].strip()) or '.jpg'
        if ext == '.jpe':
            ext = '.jpg'
        output = settings.upload_path / f'remote_{uuid.uuid4().hex}{ext}'
        output.write_bytes(response.content)
        return output.resolve()


def open_image(path: Path) -> Image.Image:
    try:
        image = Image.open(path)
        image.load()
        return image.convert('RGB')
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f'Failed to open image: {exc}') from exc


def save_pil_image(image: Image.Image, filename_prefix: str, suffix: str = '.png') -> Path:
    output = settings.upload_path / f'{filename_prefix}_{uuid.uuid4().hex}{suffix}'
    image.save(output)
    return output.resolve()


def _flatten_for_jpeg(image: Image.Image) -> Image.Image:
    if image.mode == 'RGBA':
        background = Image.new('RGB', image.size, (255, 255, 255))
        background.paste(image, mask=image.getchannel('A'))
        return background
    return image.convert('RGB')


def save_debug_bundle(image: Image.Image, stem: str) -> dict[str, str]:
    if not settings.ENABLE_SAVE_DEBUG_ARTIFACTS:
        return {}
    thumb = image.copy()
    thumb.thumbnail((settings.THUMBNAIL_SIZE, settings.THUMBNAIL_SIZE))
    thumb = _flatten_for_jpeg(thumb)
    thumb_path = settings.artifact_path / f'{stem}_{uuid.uuid4().hex}_thumb.jpg'
    thumb.save(thumb_path, quality=settings.JPEG_QUALITY)
    return {'thumbnail': str(thumb_path.resolve())}


def image_to_bytes(image: Image.Image, format: str = 'PNG') -> bytes:
    buf = io.BytesIO()
    image.save(buf, format=format)
    return buf.getvalue()
