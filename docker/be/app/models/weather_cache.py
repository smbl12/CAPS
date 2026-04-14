
from datetime import datetime

from sqlalchemy import DateTime, Float, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class WeatherCache(Base):
    __tablename__ = "weather_cache"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    region_code: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    temperature: Mapped[float] = mapped_column(Float, nullable=False)
    feels_like_temperature: Mapped[float | None] = mapped_column(Float, nullable=True)
    humidity: Mapped[float | None] = mapped_column(Float, nullable=True)
    rain_status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    wind_speed: Mapped[float | None] = mapped_column(Float, nullable=True)
    sky_status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
