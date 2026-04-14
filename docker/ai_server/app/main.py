from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api.inference import router as inference_router
from app.core.config import settings
from app.services.bootstrap_models import maybe_bootstrap_on_startup
from app.services.model_runtime import registry
from app.services.runtime import health_snapshot

logging.basicConfig(level=getattr(logging, settings.LOG_LEVEL.upper(), logging.INFO))
logger = logging.getLogger(__name__)

app = FastAPI(title=settings.APP_NAME, debug=settings.DEBUG)
app.add_middleware(
    CORSMiddleware,
    allow_origins=['*'],
    allow_credentials=False,
    allow_methods=['*'],
    allow_headers=['*'],
)
app.include_router(inference_router)

app.mount('/uploads', StaticFiles(directory=str(settings.upload_path)), name='uploads')
app.mount('/artifacts', StaticFiles(directory=str(settings.artifact_path)), name='artifacts')


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    registry.counters.errors += 1
    logger.exception('Unhandled exception on %s', request.url.path)
    return JSONResponse(status_code=500, content={'detail': str(exc), 'path': request.url.path})


@app.on_event('startup')
async def startup_event() -> None:
    settings.upload_path.mkdir(parents=True, exist_ok=True)
    settings.artifact_path.mkdir(parents=True, exist_ok=True)
    maybe_bootstrap_on_startup()
    logger.info('AI server starting')
    logger.info('upload_dir=%s', settings.upload_path)
    logger.info('artifact_dir=%s', settings.artifact_path)
    logger.info('device=%s', settings.DEVICE)


@app.get('/')
async def root() -> dict:
    health = health_snapshot()
    return {
        'ok': health.ok,
        'app_name': health.app_name,
        'env': health.env,
        'device': health.device,
        'upload_dir': health.upload_dir,
        'artifact_dir': health.artifact_dir,
        'models': health.models.model_dump(),
        'counters': health.counters.model_dump(),
    }
