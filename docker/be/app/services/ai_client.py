from __future__ import annotations

import json
import mimetypes
from pathlib import Path
import shutil
import uuid
from urllib.parse import unquote, urlparse

import httpx

from app.core.config import settings


def ai_server_enabled() -> bool:
    return bool(settings.AI_SERVER_BASE_URL)


def _headers() -> dict[str, str]:
    headers: dict[str, str] = {}
    if settings.AI_SERVER_SHARED_SECRET:
        headers['X-AI-SECRET'] = settings.AI_SERVER_SHARED_SECRET
    return headers


def _image_url_to_path(image_url: str) -> Path:
    parsed = urlparse(image_url)
    path = unquote(parsed.path or '')
    marker = '/uploads/'
    if marker not in path:
        raise ValueError('Uploaded image URL format is invalid')
    rel = path.split(marker, 1)[1]
    return settings.upload_path / rel


def _timeout() -> httpx.Timeout:
    return httpx.Timeout(
        timeout=settings.AI_SERVER_TIMEOUT_SECONDS,
        connect=settings.AI_SERVER_CONNECT_TIMEOUT_SECONDS,
    )


def _base() -> str:
    if not settings.AI_SERVER_BASE_URL:
        raise RuntimeError('AI server is not configured')
    return settings.AI_SERVER_BASE_URL.rstrip('/')


def _mirror_ai_file_to_backend_uploads(local_or_remote_path: str | None) -> str | None:
    if not local_or_remote_path:
        return None

    parsed = urlparse(local_or_remote_path)
    source: Path | None = None
    if parsed.scheme in {'http', 'https'}:
        path = unquote(parsed.path or '')
        marker = '/uploads/'
        artifact_marker = '/artifacts/'
        if marker in path:
            rel = path.split(marker, 1)[1]
            source = settings.upload_path.parent / 'ai_server' / 'ai_uploads' / rel
        elif artifact_marker in path:
            rel = path.split(artifact_marker, 1)[1]
            source = settings.upload_path.parent / 'ai_server' / 'artifacts' / rel
        else:
            return local_or_remote_path
    else:
        source = Path(local_or_remote_path).expanduser().resolve()

    if source is None or not source.exists() or not source.is_file():
        return None

    ext = source.suffix.lower() or '.png'
    target_dir = settings.upload_path / 'ai_crops'
    target_dir.mkdir(parents=True, exist_ok=True)
    target_name = f"{source.stem}_{uuid.uuid4().hex}{ext}"
    target = target_dir / target_name
    shutil.copy2(source, target)
    return settings.public_upload_url(f"ai_crops/{target_name}")


def _call_json(endpoint: str, payload: dict) -> dict:
    with httpx.Client(timeout=_timeout(), headers=_headers()) as client:
        response = client.post(f"{_base()}/{endpoint}", json=payload)
        response.raise_for_status()
        return response.json()


def _call_upload(endpoint: str, local_path: Path) -> dict:
    content_type = mimetypes.guess_type(local_path.name)[0] or 'application/octet-stream'
    with local_path.open('rb') as fh:
        files = {'file': (local_path.name, fh, content_type)}
        with httpx.Client(timeout=_timeout(), headers=_headers()) as client:
            response = client.post(f"{_base()}/{endpoint}", files=files)
            response.raise_for_status()
            return response.json()


def _request_ai(endpoint_from_path: str, endpoint_upload: str, image_url: str) -> dict:
    local_path = _image_url_to_path(image_url)
    payload = {'local_path': str(local_path), 'filename_hint': local_path.name}
    try:
        return _call_json(endpoint_from_path, payload)
    except Exception:
        # Fall back to multipart upload so backend->AI keeps working even if
        # local-path access is disabled or path resolution differs slightly.
        return _call_upload(endpoint_upload, local_path)


def analyze_cloth(image_url: str) -> dict:
    data = _request_ai('analyze-cloth-from-path', 'analyze-cloth', image_url)
    embedding = data.get('embedding') or {}
    vector = embedding.get('vector') if isinstance(embedding, dict) else None
    return {
        'predicted_category': data.get('category'),
        'predicted_subcategory': data.get('subcategory'),
        'predicted_detail_tag': data.get('detail_tag') or data.get('subcategory'),
        'predicted_color': data.get('color'),
        'predicted_season': data.get('season') or 'all',
        'predicted_style_tag': data.get('style_tag') or 'casual',
        'confidence': data.get('confidence'),
        'embedding_json': json.dumps(vector, ensure_ascii=False) if vector else None,
    }


def parse_person(image_url: str) -> list[dict]:
    data = _request_ai('parse-person-from-path', 'parse-person', image_url)
    items = []
    for item in data.get('items', []):
        embedding = item.get('embedding') or {}
        vector = embedding.get('vector') if isinstance(embedding, dict) else None
        crop_url = _mirror_ai_file_to_backend_uploads(item.get('crop_path'))
        items.append({
            'crop_image_url': crop_url or item.get('crop_path'),
            'category': item.get('category'),
            'subcategory': item.get('subcategory') or item.get('detail_tag'),
            'color': item.get('color'),
            'season': item.get('season') or 'all',
            'style_tag': item.get('style_tag') or 'casual',
            'thickness_level': item.get('thickness_level'),
            'confidence_score': item.get('confidence'),
            'embedding_json': json.dumps(vector, ensure_ascii=False) if vector else None,
        })
    return items
