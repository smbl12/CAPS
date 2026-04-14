from __future__ import annotations

import logging
from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine

logger = logging.getLogger(__name__)


def _column_names(engine: Engine, table_name: str) -> set[str]:
    inspector = inspect(engine)
    try:
        return {col["name"] for col in inspector.get_columns(table_name)}
    except Exception:
        return set()


def _add_column_if_missing(engine: Engine, table_name: str, column_name: str, ddl: str) -> None:
    columns = _column_names(engine, table_name)
    if column_name in columns:
        return
    logger.warning("Applying lightweight migration: %s.%s", table_name, column_name)
    with engine.begin() as connection:
        connection.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {ddl}"))


def run_startup_migrations(engine: Engine) -> None:
    # clothes
    _add_column_if_missing(engine, "clothes", "crop_image_url", "crop_image_url VARCHAR(500)")
    _add_column_if_missing(engine, "clothes", "subcategory", "subcategory VARCHAR(50)")
    _add_column_if_missing(engine, "clothes", "predicted_subcategory", "predicted_subcategory VARCHAR(50)")
    _add_column_if_missing(engine, "clothes", "embedding_json", "embedding_json TEXT")

    # person_capture_sessions
    _add_column_if_missing(engine, "person_capture_sessions", "upload_type", "upload_type VARCHAR(20) NOT NULL DEFAULT 'person'")
    _add_column_if_missing(engine, "person_capture_sessions", "error_message", "error_message VARCHAR(500)")

    # person_capture_items
    _add_column_if_missing(engine, "person_capture_items", "embedding_json", "embedding_json TEXT")
