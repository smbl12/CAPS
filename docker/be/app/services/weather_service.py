from __future__ import annotations

from datetime import datetime, timedelta, timezone

import requests
from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.weather_cache import WeatherCache
from app.utils.kma_grid import latlon_to_grid


KST = timezone(timedelta(hours=9))


def _latest_base_time(now_kst: datetime) -> tuple[str, str]:
    slots = [2, 5, 8, 11, 14, 17, 20, 23]
    base_date = now_kst.date()
    hour = now_kst.hour

    selected = None
    for slot in reversed(slots):
        if hour >= slot + 1:
            selected = slot
            break

    if selected is None:
        base_date = base_date - timedelta(days=1)
        selected = 23

    return base_date.strftime("%Y%m%d"), f"{selected:02d}00"



def _to_rain_status(pty: str | None, pop: str | None) -> str:
    if pty == "1":
        return "rain"
    if pty == "2":
        return "rain_snow"
    if pty == "3":
        return "snow"
    if pty == "4":
        return "shower"
    try:
        if pop is not None and int(float(pop)) >= 60:
            return "possible_rain"
    except Exception:
        pass
    return "clear"



def _to_sky_status(sky: str | None) -> str:
    if sky == "1":
        return "clear"
    if sky == "3":
        return "cloudy"
    if sky == "4":
        return "overcast"
    return "unknown"



def _fetch_kma_weather(nx: int, ny: int) -> dict:
    if not settings.KMA_SERVICE_KEY:
        raise HTTPException(status_code=500, detail="KMA_SERVICE_KEY is missing in .env")

    now_kst = datetime.now(KST)
    base_date, base_time = _latest_base_time(now_kst)

    url = f"{settings.KMA_BASE_URL}/getVilageFcst"
    params = {
        "serviceKey": settings.KMA_SERVICE_KEY,
        "pageNo": 1,
        "numOfRows": 1000,
        "dataType": "JSON",
        "base_date": base_date,
        "base_time": base_time,
        "nx": nx,
        "ny": ny,
    }

    response = requests.get(url, params=params, timeout=15)
    response.raise_for_status()
    data = response.json()

    try:
        items = data["response"]["body"]["items"]["item"]
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Unexpected KMA response: {data}") from exc

    current_fcst_date = now_kst.strftime("%Y%m%d")
    current_fcst_time = now_kst.strftime("%H00")
    matched = [i for i in items if i.get("fcstDate") == current_fcst_date and i.get("fcstTime") >= current_fcst_time]
    target_items = matched[:20] if matched else items[:20]

    category_map: dict[str, str] = {}
    for item in target_items:
        category = item.get("category")
        if category and category not in category_map:
            category_map[category] = item.get("fcstValue")

    temperature = float(category_map.get("TMP", 20.0))
    humidity = float(category_map.get("REH", 50.0)) if category_map.get("REH") is not None else None
    wind_speed = float(category_map.get("WSD", 1.0)) if category_map.get("WSD") is not None else None
    pop = category_map.get("POP")
    pty = category_map.get("PTY")
    sky = category_map.get("SKY")

    feels_like = temperature
    if wind_speed is not None and temperature <= 10:
        feels_like = temperature - min(4.0, wind_speed * 0.5)
    elif humidity is not None and temperature >= 26:
        feels_like = temperature + min(3.0, max(0.0, (humidity - 60) * 0.05))

    observed_at = datetime.now(timezone.utc)
    return {
        "region_code": f"{nx}_{ny}",
        "nx": nx,
        "ny": ny,
        "temperature": round(temperature, 1),
        "feels_like_temperature": round(feels_like, 1),
        "humidity": humidity,
        "rain_status": _to_rain_status(pty, pop),
        "wind_speed": wind_speed,
        "sky_status": _to_sky_status(sky),
        "observed_at": observed_at,
        "source": "kma",
    }



def _mock_weather(nx: int, ny: int) -> dict:
    observed_at = datetime.now(timezone.utc)
    return {
        "region_code": f"{nx}_{ny}",
        "nx": nx,
        "ny": ny,
        "temperature": 18.0,
        "feels_like_temperature": 17.0,
        "humidity": 55.0,
        "rain_status": "clear",
        "wind_speed": 2.0,
        "sky_status": "cloudy",
        "observed_at": observed_at,
        "source": "mock",
    }



def get_current_weather(db: Session, lat: float, lon: float) -> dict:
    nx, ny = latlon_to_grid(lat, lon)
    region_code = f"{nx}_{ny}"

    cached = (
        db.query(WeatherCache)
        .filter(WeatherCache.region_code == region_code)
        .order_by(WeatherCache.observed_at.desc())
        .first()
    )
    if cached:
        age = datetime.now(timezone.utc) - cached.observed_at
        if age <= timedelta(minutes=settings.WEATHER_CACHE_MINUTES):
            return {
                "region_code": cached.region_code,
                "nx": nx,
                "ny": ny,
                "temperature": cached.temperature,
                "feels_like_temperature": cached.feels_like_temperature,
                "humidity": cached.humidity,
                "rain_status": cached.rain_status,
                "wind_speed": cached.wind_speed,
                "sky_status": cached.sky_status,
                "observed_at": cached.observed_at,
                "source": "cache",
            }

    try:
        weather = _fetch_kma_weather(nx, ny)
    except Exception:
        weather = _mock_weather(nx, ny)

    db.add(
        WeatherCache(
            region_code=weather["region_code"],
            temperature=weather["temperature"],
            feels_like_temperature=weather["feels_like_temperature"],
            humidity=weather["humidity"],
            rain_status=weather["rain_status"],
            wind_speed=weather["wind_speed"],
            sky_status=weather["sky_status"],
            observed_at=weather["observed_at"],
        )
    )
    db.commit()
    return weather
