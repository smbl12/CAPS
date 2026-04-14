from __future__ import annotations

from fastapi import Header, HTTPException, status

from app.core.config import settings


def verify_shared_secret(x_ai_secret: str | None = Header(default=None)) -> None:
    if not settings.REQUIRE_SHARED_SECRET:
        return
    if not x_ai_secret or x_ai_secret != settings.AI_SERVER_SHARED_SECRET:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail='Invalid AI shared secret')
