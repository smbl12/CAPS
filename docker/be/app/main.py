from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from app.api.auth import router as auth_router
from app.api.captures import router as captures_router
from app.api.clothes import router as clothes_router
from app.api.recommendations import router as recommendations_router
from app.api.stats import router as stats_router
from app.api.weather import router as weather_router
from app.api.wear_logs import router as wear_logs_router
from app.core.config import settings
from app.core.database import Base, engine
from app.core.db_migrations import run_startup_migrations
from app.models import cloth, recommendation_log, user, wear_log, weather_cache
from app.models import person_capture_item, person_capture_session


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.APP_NAME,
        version="0.2.0",
        debug=settings.DEBUG,
        description="Weather + wardrobe based clothing recommendation backend",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    upload_path = Path(settings.UPLOAD_DIR)
    upload_path.mkdir(parents=True, exist_ok=True)

    Base.metadata.create_all(bind=engine)
    run_startup_migrations(engine)
    app.mount("/uploads", StaticFiles(directory=str(upload_path)), name="uploads")

    @app.get("/", tags=["Health"])
    def root():
        return {
            "message": "Wardrobe Backend is running",
            "env": settings.APP_ENV,
            "docs": "/docs",
        }

    @app.get("/health", tags=["Health"])
    def health_check():
        db_ok = True
        try:
            with engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except Exception:
            db_ok = False

        return {
            "status": "ok" if db_ok else "degraded",
            "database": "connected" if db_ok else "disconnected",
        }

    @app.exception_handler(Exception)
    async def unhandled_exception_handler(request, exc):
        if settings.DEBUG:
            return JSONResponse(
                status_code=500,
                content={
                    "detail": str(exc),
                    "type": exc.__class__.__name__,
                },
            )
        return JSONResponse(status_code=500, content={"detail": "Internal server error"})

    app.include_router(auth_router, prefix="/auth", tags=["Auth"])
    app.include_router(captures_router, prefix="/captures", tags=["Captures"])
    app.include_router(clothes_router, prefix="/clothes", tags=["Clothes"])
    app.include_router(weather_router, prefix="/weather", tags=["Weather"])
    app.include_router(recommendations_router, prefix="/recommendations", tags=["Recommendation"])
    app.include_router(wear_logs_router, prefix="/wear-logs", tags=["Wear Logs"])
    app.include_router(stats_router, prefix="/stats", tags=["Stats"])

    return app


app = create_app()
