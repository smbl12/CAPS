from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models.cloth import Cloth
from app.models.recommendation_log import RecommendationLog
from app.models.user import User
from app.models.wear_log import WearLog


def _effective_temp(weather: dict) -> float:
    return float(weather.get("feels_like_temperature") or weather.get("temperature") or 20.0)


def _target_thickness_ranges(temp: float) -> set[int]:
    if temp >= 28:
        return {1, 2}
    if 23 <= temp <= 27:
        return {1, 2, 3}
    if 17 <= temp <= 22:
        return {2, 3}
    if 10 <= temp <= 16:
        return {3, 4}
    return {4, 5}


def _score_cloth(cloth: Cloth, weather: dict, preferred_style: str | None, recent_ids: set[int]) -> int:
    score = 0
    eff_temp = _effective_temp(weather)
    valid_thickness = _target_thickness_ranges(eff_temp)

    if cloth.thickness_level in valid_thickness:
        score += 4

    if preferred_style and cloth.style_tag == preferred_style:
        score += 2

    if cloth.id in recent_ids:
        score -= 2

    rain_status = str(weather.get("rain_status") or "clear")
    wind_speed = float(weather.get("wind_speed") or 0.0)

    if rain_status not in {"none", "0", "clear", "unknown"}:
        if cloth.category == "outer":
            score += 3
        if cloth.category == "shoes" and cloth.color in {"white", "beige"}:
            score -= 2

    if wind_speed >= 5.0 and cloth.category == "outer":
        score += 2

    if cloth.category == "outer" and eff_temp >= 24:
        score -= 3
    shoe_detail = cloth.subcategory or cloth.detail_tag
    if cloth.category == "shoes" and eff_temp >= 28 and shoe_detail == "boots":
        score -= 2

    # season is only a soft hint
    if eff_temp <= 9 and cloth.season == "winter":
        score += 1
    elif eff_temp >= 23 and cloth.season == "summer":
        score += 1
    elif cloth.season == "all":
        score += 1

    return score


def get_today_recommendation(db: Session, user: User, weather: dict) -> dict:
    clothes = db.query(Cloth).filter(Cloth.user_id == user.id, Cloth.is_active == True).all()

    recent_date = datetime.now(timezone.utc).date() - timedelta(days=3)
    recent_logs = db.query(WearLog).filter(WearLog.user_id == user.id, WearLog.worn_date >= recent_date).all()
    recent_ids = {log.cloth_id for log in recent_logs}

    grouped: dict[str, list[tuple[int, Cloth]]] = {"top": [], "bottom": [], "outer": [], "shoes": []}
    for cloth in clothes:
        if cloth.category not in grouped:
            continue
        score = _score_cloth(cloth, weather, user.preferred_style, recent_ids)
        grouped[cloth.category].append((score, cloth))

    def pick_best(category: str):
        items = grouped[category]
        if not items:
            return None
        items.sort(key=lambda x: (x[0], x[1].updated_at), reverse=True)
        return items[0][1]

    top = pick_best("top")
    bottom = pick_best("bottom")
    outer = pick_best("outer")
    shoes = pick_best("shoes")

    weather_summary = (
        f"temp={weather.get('temperature')}, feels_like={weather.get('feels_like_temperature')}, "
        f"rain={weather.get('rain_status')}, humidity={weather.get('humidity')}, wind={weather.get('wind_speed')}"
    )

    log = RecommendationLog(
        user_id=user.id,
        weather_summary=weather_summary,
        recommended_top_id=top.id if top else None,
        recommended_bottom_id=bottom.id if bottom else None,
        recommended_outer_id=outer.id if outer else None,
        recommended_shoes_id=shoes.id if shoes else None,
    )
    db.add(log)
    db.commit()

    return {
        "weather_summary": weather_summary,
        "generated_at": datetime.now(timezone.utc),
        "recommendations": {"top": top, "bottom": bottom, "outer": outer, "shoes": shoes},
    }
