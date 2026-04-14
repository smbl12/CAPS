from __future__ import annotations

import logging
from pathlib import Path

from app.core.config import settings
from app.services.human_parsing_service import parse_fashion_image

logger = logging.getLogger(__name__)

COLORS = ["black", "white", "gray", "navy", "blue", "beige", "brown", "red", "green"]


def _fallback_analyze_from_filename(image_url: str) -> dict:
    filename = Path(image_url).name.lower()
    category = None
    subcategory = None
    if "hood" in filename:
        category, subcategory = "top", "hoodie"
    elif any(keyword in filename for keyword in ["shirt", "tee", "top"]):
        category, subcategory = "top", "tee"
    elif any(keyword in filename for keyword in ["pants", "jean", "slacks", "skirt", "shorts"]):
        category = "bottom"
        subcategory = "skirt" if "skirt" in filename else ("shorts" if "short" in filename else "pants")
    elif any(keyword in filename for keyword in ["coat", "jacket", "outer", "cardigan", "blazer"]):
        category, subcategory = "outer", "jacket"
    elif any(keyword in filename for keyword in ["shoe", "sneaker", "boot"]):
        category = "shoes"
        subcategory = "boots" if "boot" in filename else "sneakers"

    color = next((c for c in COLORS if c in filename), None)
    season = "all"
    style_tag = "casual"
    return {
        "predicted_category": category,
        "predicted_subcategory": subcategory,
        "predicted_detail_tag": subcategory,
        "predicted_color": color,
        "predicted_season": season,
        "predicted_style_tag": style_tag,
        "confidence": 0.45,
    }



def analyze_image_url(image_url: str) -> dict:
    if settings.ENABLE_HUMAN_PARSING:
        try:
            parsed = parse_fashion_image(image_url)
            if parsed.get("detected"):
                return {
                    "predicted_category": parsed.get("predicted_category"),
                    "predicted_subcategory": parsed.get("predicted_subcategory") or parsed.get("predicted_detail_tag"),
                    "predicted_detail_tag": parsed.get("predicted_detail_tag") or parsed.get("predicted_subcategory"),
                    "predicted_color": parsed.get("predicted_color"),
                    "predicted_season": parsed.get("predicted_season", "all"),
                    "predicted_style_tag": parsed.get("predicted_style_tag") or "casual",
                }
        except Exception as exc:
            logger.exception("Human parsing analyze failed for %s: %s", image_url, exc)
    fallback = _fallback_analyze_from_filename(image_url)
    return {
        "predicted_category": fallback.get("predicted_category"),
        "predicted_subcategory": fallback.get("predicted_subcategory"),
        "predicted_detail_tag": fallback.get("predicted_detail_tag"),
        "predicted_color": fallback.get("predicted_color"),
        "predicted_season": fallback.get("predicted_season", "all"),
        "predicted_style_tag": fallback.get("predicted_style_tag") or "casual",
    }
