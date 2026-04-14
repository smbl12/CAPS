from datetime import datetime

from pydantic import BaseModel


class WeatherResponse(BaseModel):
    region_code: str
    nx: int | None = None
    ny: int | None = None
    temperature: float
    feels_like_temperature: float | None = None
    humidity: float | None = None
    rain_status: str | None = None
    wind_speed: float | None = None
    sky_status: str | None = None
    observed_at: datetime
    source: str
