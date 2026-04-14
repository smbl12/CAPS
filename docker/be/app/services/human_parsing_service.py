from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from urllib.parse import urlparse

import numpy as np
from PIL import Image

from app.core.config import settings
from app.services.color_extraction_service import extract_dominant_color

TOP_LABELS = {
    "top", "upper-clothes", "upper clothes", "upper_clothes", "shirt", "t-shirt", "tee",
    "sweater", "sweatshirt", "hoodie", "blouse",
}
BOTTOM_LABELS = {"pants", "trousers", "jeans", "shorts", "skirt", "leggings", "bottom"}
SHOES_LABELS = {
    "shoe", "shoes", "left-shoe", "right-shoe", "left shoe", "right shoe",
    "boot", "boots", "sneaker", "sneakers", "footwear",
}
DRESS_LABELS = {"dress", "onepiece", "one-piece", "one piece", "robe"}
OUTER_HINT_LABELS = {
    "coat", "jacket", "cardigan", "blazer", "vest", "parka", "windbreaker",
    "padding", "puffer", "outer", "outerwear",
}
IGNORE_LABELS = {
    "background", "bg", "hat", "hair", "face", "sunglasses", "glove", "gloves",
    "scarf", "bag", "belt", "sock", "socks", "skin", "left-arm", "right-arm",
    "left-leg", "right-leg", "arm", "leg", "neck",
}
UPPER_ZERO_SHOT_LABELS = [
    "coat", "jacket", "cardigan", "blazer", "padding jacket", "hoodie",
    "shirt", "t-shirt", "knit sweater", "sweatshirt",
]
OUTER_LABELS = {"coat", "jacket", "cardigan", "blazer", "padding jacket"}


def _normalize_label(label: str | None) -> str:
    if not label:
        return ""
    return " ".join(label.strip().lower().replace("_", " ").replace("/", " ").split())


def _image_url_to_path(image_url: str) -> Path:
    parsed = urlparse(image_url)
    path = parsed.path
    marker = "/uploads/"
    if marker not in path:
        raise ValueError("Uploaded image URL format is invalid")
    rel = path.split(marker, 1)[1]
    return Path(settings.UPLOAD_DIR) / rel


@lru_cache(maxsize=1)
def _get_segmentation_pipeline():
    try:
        from transformers import pipeline
        return pipeline("image-segmentation", model=settings.HUMAN_PARSING_MODEL_ID)
    except Exception:
        return None


@lru_cache(maxsize=1)
def _get_upper_classifier_pipeline():
    try:
        from transformers import pipeline
        return pipeline("zero-shot-image-classification", model=settings.UPPER_CLASSIFIER_MODEL_ID)
    except Exception:
        return None


def _mask_to_bool(mask_image: Image.Image, size: tuple[int, int]) -> np.ndarray:
    mask = mask_image.convert("L")
    if mask.size != size:
        mask = mask.resize(size, Image.NEAREST)
    mask_np = np.array(mask)
    return mask_np > 0


def _bbox_from_mask(mask_bool: np.ndarray) -> tuple[int, int, int, int] | None:
    ys, xs = np.where(mask_bool)
    if len(xs) == 0 or len(ys) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def _pad_bbox(bbox: tuple[int, int, int, int], image_size: tuple[int, int], pad_ratio: float = 0.06) -> tuple[int, int, int, int]:
    x1, y1, x2, y2 = bbox
    width, height = image_size
    bw = x2 - x1
    bh = y2 - y1
    pad_x = max(8, int(bw * pad_ratio))
    pad_y = max(8, int(bh * pad_ratio))
    return (max(0, x1 - pad_x), max(0, y1 - pad_y), min(width, x2 + pad_x), min(height, y2 + pad_y))


def _merge_masks(masks: list[np.ndarray], size: tuple[int, int]) -> np.ndarray | None:
    if not masks:
        return None
    merged = np.zeros((size[1], size[0]), dtype=bool)
    for mask in masks:
        merged |= mask
    return merged if merged.any() else None


def _save_masked_crop(source_image: Image.Image, source_path: Path, category: str, subcategory: str | None, merged_mask: np.ndarray) -> tuple[str, Image.Image, tuple[int, int, int, int]]:
    bbox = _bbox_from_mask(merged_mask)
    if bbox is None:
        raise ValueError(f"No mask area for category={category}")
    padded_bbox = _pad_bbox(bbox, source_image.size)
    x1, y1, x2, y2 = padded_bbox
    image_rgba = source_image.convert("RGBA")
    mask_image = Image.fromarray((merged_mask.astype(np.uint8) * 255), mode="L")
    transparent = Image.new("RGBA", source_image.size, (0, 0, 0, 0))
    masked = Image.composite(image_rgba, transparent, mask_image)
    crop = masked.crop((x1, y1, x2, y2))
    filename = f"{source_path.stem}_{category}"
    if subcategory:
        filename += f"_{subcategory.replace(' ', '_')}"
    filename += ".png"
    upload_dir = Path(settings.UPLOAD_DIR)
    upload_dir.mkdir(parents=True, exist_ok=True)
    crop_path = upload_dir / filename
    crop.save(crop_path)
    crop_url = f"{settings.BASE_URL}/uploads/{filename}"
    return crop_url, crop, padded_bbox


def _compute_confidence(mask: np.ndarray, bbox: tuple[int, int, int, int], image_size: tuple[int, int], classifier_score: float | None = None) -> float:
    image_area = max(1, image_size[0] * image_size[1])
    mask_area = int(mask.sum())
    area_ratio = mask_area / image_area
    x1, y1, x2, y2 = bbox
    box_area = max(1, (x2 - x1) * (y2 - y1))
    fill_ratio = min(1.0, mask_area / box_area)
    score = 0.35 + min(0.3, area_ratio * 2.0) + 0.2 * fill_ratio
    if classifier_score is not None:
        score += 0.15 * max(0.0, min(1.0, classifier_score))
    return round(max(0.0, min(0.98, score)), 4)


def _classify_upper_or_outer(crop_image: Image.Image, segmentation_hint: str | None = None) -> tuple[str, str | None, float]:
    if segmentation_hint and _normalize_label(segmentation_hint) in OUTER_HINT_LABELS:
        hint = _normalize_label(segmentation_hint)
        return ("outer", hint if hint in OUTER_LABELS else "jacket", 0.82)
    classifier = _get_upper_classifier_pipeline()
    if classifier is None:
        return ("top", None, 0.55)
    try:
        rgb_crop = Image.new("RGB", crop_image.size, (255, 255, 255))
        if crop_image.mode != "RGBA":
            crop_image = crop_image.convert("RGBA")
        rgb_crop.paste(crop_image, mask=crop_image.split()[-1])
        result = classifier(rgb_crop, candidate_labels=UPPER_ZERO_SHOT_LABELS)
        labels = result.get("labels", [])
        scores = result.get("scores", [])
        if not labels or not scores:
            return ("top", None, 0.55)
        best_label = _normalize_label(labels[0])
        best_score = float(scores[0])
        category = "outer" if best_label in OUTER_LABELS else "top"
        return (category, best_label, best_score)
    except Exception:
        return ("top", None, 0.55)


def _infer_detail_for_bottom(segments: list[str]) -> str:
    normalized = {_normalize_label(s) for s in segments}
    if "skirt" in normalized:
        return "skirt"
    if "shorts" in normalized:
        return "shorts"
    return "pants"


def _infer_detail_for_shoes(segments: list[str]) -> str:
    normalized = {_normalize_label(s) for s in segments}
    if "boot" in normalized or "boots" in normalized:
        return "boots"
    return "sneakers"


def _weather_agnostic_season_and_thickness(category: str, subcategory: str | None) -> tuple[str, int]:
    sub = _normalize_label(subcategory)
    if category == "shoes":
        return "all", 2
    if category == "outer":
        if sub in {"padding jacket", "coat"}:
            return "all", 5
        if sub in {"cardigan", "blazer", "jacket"}:
            return "all", 4
        return "all", 4
    if category == "top":
        if sub in {"hoodie", "knit sweater", "sweatshirt"}:
            return "all", 3
        if sub in {"shirt", "t-shirt"}:
            return "all", 2
        return "all", 3
    if category == "bottom":
        return "all", 3
    return "all", 3


def _group_segments(segments: list[dict], image_size: tuple[int, int]) -> dict[str, dict]:
    grouped = {
        "upper": {"masks": [], "labels": []},
        "bottom": {"masks": [], "labels": []},
        "shoes": {"masks": [], "labels": []},
        "dress": {"masks": [], "labels": []},
    }
    for seg in segments:
        label = _normalize_label(seg.get("label"))
        if not label or label in IGNORE_LABELS:
            continue
        mask_image = seg.get("mask")
        if mask_image is None:
            continue
        mask_bool = _mask_to_bool(mask_image, image_size)
        if not mask_bool.any():
            continue
        if label in TOP_LABELS or label in OUTER_HINT_LABELS:
            grouped["upper"]["masks"].append(mask_bool)
            grouped["upper"]["labels"].append(label)
        elif label in BOTTOM_LABELS:
            grouped["bottom"]["masks"].append(mask_bool)
            grouped["bottom"]["labels"].append(label)
        elif label in SHOES_LABELS:
            grouped["shoes"]["masks"].append(mask_bool)
            grouped["shoes"]["labels"].append(label)
        elif label in DRESS_LABELS:
            grouped["dress"]["masks"].append(mask_bool)
            grouped["dress"]["labels"].append(label)
    return grouped


def _build_item(source_image: Image.Image, source_path: Path, merged_mask: np.ndarray, category: str, subcategory: str | None, labels: list[str], classifier_score: float | None = None) -> dict:
    crop_url, _crop, bbox = _save_masked_crop(source_image, source_path, category, subcategory, merged_mask)
    color = extract_dominant_color(crop_url)
    season, thickness = _weather_agnostic_season_and_thickness(category, subcategory)
    confidence = _compute_confidence(merged_mask, bbox, source_image.size, classifier_score)
    return {
        "crop_image_url": crop_url,
        "category": category,
        "subcategory": subcategory,
        "color": color,
        "season": season,
        "style_tag": None,
        "thickness_level": thickness,
        "confidence_score": confidence,
    }


def _fallback_parse(image: Image.Image, image_path: Path) -> list[dict]:
    w, h = image.size
    bands = [
        ("top", None, (0, 0, w, int(h * 0.42))),
        ("bottom", "pants", (0, int(h * 0.42), w, int(h * 0.78))),
        ("shoes", "sneakers", (0, int(h * 0.78), w, h)),
    ]
    out = []
    for category, subcategory, box in bands:
        x1, y1, x2, y2 = box
        mask = np.zeros((h, w), dtype=bool)
        mask[y1:y2, x1:x2] = True
        out.append(_build_item(image, image_path, mask, category, subcategory, []))
    return out


def parse_person_image(image_url: str) -> list[dict]:
    image_path = _image_url_to_path(image_url)
    if not image_path.exists():
        raise FileNotFoundError(f"Image not found: {image_path}")
    image = Image.open(image_path).convert("RGB")
    if not settings.ENABLE_HUMAN_PARSING:
        return _fallback_parse(image, image_path)

    seg_pipeline = _get_segmentation_pipeline()
    if seg_pipeline is None:
        return _fallback_parse(image, image_path)

    try:
        segments = seg_pipeline(image)
        grouped = _group_segments(segments, image.size)
    except Exception:
        return _fallback_parse(image, image_path)

    outputs: list[dict] = []

    merged_upper = _merge_masks(grouped["upper"]["masks"], image.size)
    if merged_upper is not None:
        upper_hint = next((lbl for lbl in grouped["upper"]["labels"] if lbl in OUTER_HINT_LABELS), None)
        tmp_url, upper_crop, _bbox = _save_masked_crop(image, image_path, "upper", None, merged_upper)
        upper_category, upper_subcategory, upper_cls_score = _classify_upper_or_outer(upper_crop, upper_hint)
        # cleanup temp crop if different
        try:
            tmp_path = _image_url_to_path(tmp_url)
            if tmp_path.exists():
                tmp_path.unlink(missing_ok=True)
        except Exception:
            pass
        outputs.append(_build_item(image, image_path, merged_upper, upper_category, upper_subcategory, grouped["upper"]["labels"], upper_cls_score))

    merged_bottom = _merge_masks(grouped["bottom"]["masks"], image.size)
    if merged_bottom is not None:
        bottom_sub = _infer_detail_for_bottom(grouped["bottom"]["labels"])
        outputs.append(_build_item(image, image_path, merged_bottom, "bottom", bottom_sub, grouped["bottom"]["labels"]))

    merged_shoes = _merge_masks(grouped["shoes"]["masks"], image.size)
    if merged_shoes is not None:
        shoes_sub = _infer_detail_for_shoes(grouped["shoes"]["labels"])
        outputs.append(_build_item(image, image_path, merged_shoes, "shoes", shoes_sub, grouped["shoes"]["labels"]))

    merged_dress = _merge_masks(grouped["dress"]["masks"], image.size)
    if merged_dress is not None and not any(item["category"] in {"top", "outer"} for item in outputs):
        outputs.append(_build_item(image, image_path, merged_dress, "top", "dress", grouped["dress"]["labels"]))

    if not outputs:
        return _fallback_parse(image, image_path)
    return outputs


def parse_fashion_image(image_url: str) -> dict:
    items = parse_person_image(image_url)
    if not items:
        return {
            "detected": False,
            "predicted_category": None,
            "predicted_detail_tag": None,
            "predicted_color": None,
            "predicted_season": "all",
            "predicted_style_tag": None,
            "best_mask": None,
            "confidence": 0.0,
        }
    priority = {"outer": 0, "top": 1, "bottom": 2, "shoes": 3}
    best = sorted(items, key=lambda x: priority.get(x.get("category", ""), 99))[0]
    return {
        "detected": True,
        "predicted_category": best.get("category"),
        "predicted_detail_tag": best.get("subcategory"),
        "predicted_color": best.get("color"),
        "predicted_season": best.get("season", "all"),
        "predicted_style_tag": best.get("style_tag"),
        "best_mask": None,
        "confidence": best.get("confidence_score", 0.5),
    }
