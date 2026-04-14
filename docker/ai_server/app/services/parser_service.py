from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np
from PIL import Image

from app.core.config import settings
from app.services.detector_service import DetectionBox, detect_person_items
from app.services.model_runtime import registry
from app.services.segmentation_service import SamRefineResult, apply_mask_to_crop, mask_to_bbox, refine_mask_with_sam


@dataclass
class CropRegion:
    part: str
    box: tuple[int, int, int, int]
    score: float
    detector_backend: str
    segmentation_backend: str
    mask: np.ndarray | None = None
    source: str = "yolo+parsing+sam"


BACKGROUND_LABELS = {"background", "bg", "null", "void"}

PART_SPECS: dict[str, dict] = {
    "hat": {
        "include": ["hat", "cap", "beanie", "headwear"],
        "exclude": ["hair", "face", "skin", "sunglasses"],
        "detector_labels": {"hat"},
        "vertical_band": (0.00, 0.22),
        "expand_ratio": 0.16,
        "max_components": 2,
    },
    "top": {
        "include": ["upper", "upper-clothes", "shirt", "blouse", "top", "tshirt", "t-shirt", "sweater", "sweatshirt", "hoodie", "vest", "polo", "jersey", "knit", "coat", "jacket", "cardigan", "blazer", "windbreaker"],
        "exclude": ["hair", "hat", "cap", "face", "sunglasses", "left-shoe", "right-shoe", "shoe", "sock", "socks", "skin", "arm", "hand"],
        "detector_labels": {"top", "outer"},
        "vertical_band": (0.06, 0.70),
        "expand_ratio": 0.12,
        "max_components": 2,
    },
    "bottom": {
        "include": ["pants", "trouser", "trousers", "jeans", "skirt", "shorts", "leggings", "slacks"],
        "exclude": ["left-shoe", "right-shoe", "shoe", "sock", "socks", "hair", "hat", "cap", "face", "skin", "leg", "foot"],
        "detector_labels": {"bottom", "dress"},
        "vertical_band": (0.34, 0.98),
        "expand_ratio": 0.10,
        "max_components": 2,
    },
    "shoes": {
        "include": ["shoe", "shoes", "left-shoe", "right-shoe", "sneaker", "boot", "heel", "sandals", "sandal"],
        "exclude": ["hair", "hat", "cap", "face", "skin"],
        "detector_labels": {"shoes"},
        "vertical_band": (0.76, 1.0),
        "expand_ratio": 0.20,
        "max_components": 2,
    },
    "socks": {
        "include": ["sock", "socks"],
        "exclude": ["shoe", "shoes", "left-shoe", "right-shoe", "skin", "foot"],
        "detector_labels": {"socks"},
        "vertical_band": (0.70, 0.94),
        "expand_ratio": 0.18,
        "max_components": 2,
    },
    "accessory": {
        "include": ["bag", "handbag", "backpack", "belt", "scarf"],
        "exclude": ["hair", "face", "skin"],
        "detector_labels": {"accessory"},
        "vertical_band": (0.0, 1.0),
        "expand_ratio": 0.16,
        "max_components": 3,
    },
}

SKIN_HINTS = [
    "skin", "face", "neck", "arm", "hand", "leg", "foot", "left-arm", "right-arm", "left-leg", "right-leg",
    "left-hand", "right-hand", "left-foot", "right-foot",
]


def crop_image(image: Image.Image, box: tuple[int, int, int, int], mask: np.ndarray) -> Image.Image:
    return apply_mask_to_crop(image, box, mask)


def normalize_label(label: str) -> str:
    return str(label).strip().lower().replace("_", "-")


def run_parsing(image: Image.Image) -> tuple[np.ndarray, dict[int, str]]:
    registry.ensure_segmentation_ready()

    torch = registry.torch
    processor = registry.segmentation_processor or registry.parser_processor
    model = registry.segmentation_model or registry.parser_model
    device = registry.torch_device

    inputs = processor(images=image, return_tensors="pt")
    inputs = {key: value.to(device) for key, value in inputs.items()}

    with torch.inference_mode():
        outputs = model(**inputs)
        logits = outputs.logits
        logits = torch.nn.functional.interpolate(
            logits,
            size=image.size[::-1],
            mode="bilinear",
            align_corners=False,
        )
        parsing = logits.argmax(dim=1)[0].detach().cpu().numpy()

    raw_id2label = getattr(model.config, "id2label", {}) or {}
    id2label = {int(key): normalize_label(value) for key, value in raw_id2label.items()}
    return parsing, id2label


def _get_mask_by_keywords(parsing: np.ndarray, id2label: dict[int, str], keywords: list[str]) -> np.ndarray:
    mask = np.zeros_like(parsing, dtype=bool)
    keys = [normalize_label(k) for k in keywords]
    for idx, label in id2label.items():
        if any(key in label for key in keys):
            mask |= parsing == idx
    return mask


def _get_background_mask(parsing: np.ndarray, id2label: dict[int, str]) -> np.ndarray:
    bg_ids = [idx for idx, label in id2label.items() if label in BACKGROUND_LABELS or "background" in label]
    if not bg_ids:
        return np.zeros_like(parsing, dtype=bool)
    return np.isin(parsing, bg_ids)


def _person_box_from_mask(mask: np.ndarray) -> tuple[int, int, int, int] | None:
    return mask_to_bbox(mask.astype(np.uint8))


def _bbox_mask(shape: tuple[int, int], box: tuple[int, int, int, int]) -> np.ndarray:
    mask = np.zeros(shape, dtype=bool)
    x1, y1, x2, y2 = box
    mask[y1:y2, x1:x2] = True
    return mask


def _expand_box(box: tuple[int, int, int, int], image_size: tuple[int, int], ratio: float = 0.12) -> tuple[int, int, int, int]:
    w_img, h_img = image_size
    x1, y1, x2, y2 = box
    dx = int(round((x2 - x1) * ratio))
    dy = int(round((y2 - y1) * ratio))
    return max(0, x1 - dx), max(0, y1 - dy), min(w_img, x2 + dx), min(h_img, y2 + dy)


def _vertical_gate(mask_shape: tuple[int, int], person_box: tuple[int, int, int, int] | None, band: tuple[float, float]) -> np.ndarray:
    gate = np.ones(mask_shape, dtype=bool)
    if person_box is None:
        return gate
    _, top, _, bottom = person_box
    height = max(1, bottom - top)
    y0 = max(0, top + int(round(height * band[0])))
    y1 = min(mask_shape[0], top + int(round(height * band[1])))
    gate[:] = False
    gate[y0:y1, :] = True
    return gate


def _largest_components(mask: np.ndarray, max_count: int = 2, min_area: int = 24) -> np.ndarray:
    mask_u8 = mask.astype(np.uint8)
    num_labels, labels, stats, _ = cv2.connectedComponentsWithStats(mask_u8, 8)
    if num_labels <= 1:
        return mask
    comps = []
    for comp_id in range(1, num_labels):
        area = int(stats[comp_id, cv2.CC_STAT_AREA])
        if area >= min_area:
            comps.append((comp_id, area))
    comps.sort(key=lambda x: x[1], reverse=True)
    keep = {comp_id for comp_id, _ in comps[:max_count]}
    return np.isin(labels, list(keep))


def _cleanup(mask: np.ndarray) -> np.ndarray:
    if not mask.any():
        return mask.astype(np.uint8)
    work = (mask > 0).astype(np.uint8) * 255
    kernel = np.ones((5, 5), np.uint8)
    work = cv2.medianBlur(work, 5)
    work = cv2.morphologyEx(work, cv2.MORPH_CLOSE, kernel)
    work = cv2.morphologyEx(work, cv2.MORPH_OPEN, kernel)
    return (work > 0).astype(np.uint8)


def _matching_boxes(detections: list[DetectionBox], labels: set[str]) -> list[DetectionBox]:
    return [d for d in detections if d.label in labels]


def _fallback_socks(mask_shape: tuple[int, int], person_box: tuple[int, int, int, int] | None, shoe_boxes: list[DetectionBox]) -> np.ndarray:
    if person_box is None or not shoe_boxes:
        return np.zeros(mask_shape, dtype=np.uint8)
    fallback = np.zeros(mask_shape, dtype=np.uint8)
    for shoe in shoe_boxes:
        x1, y1, x2, y2 = shoe.box
        height = max(1, y2 - y1)
        band_top = max(0, y1 - int(round(height * 0.55)))
        band_bottom = min(mask_shape[0], y1 + int(round(height * 0.15)))
        fallback[band_top:band_bottom, x1:x2] = 1
    return fallback.astype(np.uint8)


def _build_part_mask(
    image: Image.Image,
    parsing: np.ndarray,
    id2label: dict[int, str],
    detections: list[DetectionBox],
    person_box: tuple[int, int, int, int] | None,
    part: str,
) -> tuple[np.ndarray, str, float]:
    spec = PART_SPECS[part]

    part_mask = _get_mask_by_keywords(parsing, id2label, spec["include"])
    if spec["exclude"]:
        part_mask &= ~_get_mask_by_keywords(parsing, id2label, spec["exclude"])
    part_mask &= ~_get_mask_by_keywords(parsing, id2label, SKIN_HINTS)

    gate = _vertical_gate(parsing.shape, person_box, spec["vertical_band"])

    matched = _matching_boxes(detections, spec["detector_labels"])
    backend = "parsing"
    det_score = 0.0

    if matched:
        backend = "parsing+yolo"
        box_union = np.zeros_like(part_mask, dtype=bool)
        for det in matched:
            det_score = max(det_score, float(det.score))
            exp_box = _expand_box(det.box, image.size, spec.get("expand_ratio", 0.12))
            box_union |= _bbox_mask(parsing.shape, exp_box)
        base = part_mask & gate & box_union
    else:
        base = part_mask & gate

    if part == "socks" and int(base.sum()) < max(24, settings.PARSER_MIN_PIXELS // 2):
        base = (_fallback_socks(parsing.shape, person_box, _matching_boxes(detections, {"shoes"})) > 0)

    base = _largest_components(base, max_count=int(spec.get("max_components", 2)), min_area=max(24, int(settings.PARSER_MIN_PIXELS // (2 if part in {"hat", "socks", "accessory"} else 1))))
    base = _cleanup(base)
    return base.astype(np.uint8), backend, det_score


def parse_person_regions(image: Image.Image) -> tuple[list[CropRegion], dict]:
    detections, detector_backend = detect_person_items(image)
    parsing, id2label = run_parsing(image)

    background_mask = _get_background_mask(parsing, id2label)
    person_mask = ~background_mask
    person_box = _person_box_from_mask(person_mask)

    regions: list[CropRegion] = []

    for part in ["hat", "top", "bottom", "shoes", "socks", "accessory"]:
        base_mask, source_backend, det_score = _build_part_mask(
            image=image,
            parsing=parsing,
            id2label=id2label,
            detections=detections,
            person_box=person_box,
            part=part,
        )

        min_pixels = int(settings.PARSER_MIN_PIXELS)
        if part in {"hat", "socks", "accessory"}:
            min_pixels = max(24, min_pixels // 2)

        if int(base_mask.sum()) < min_pixels:
            continue

        prompt_box = mask_to_bbox(base_mask)
        if prompt_box is None:
            continue

        sam_result: SamRefineResult = refine_mask_with_sam(
            image=image,
            prompt_box=prompt_box,
            initial_mask=base_mask,
        )

        final_mask = sam_result.mask
        final_box = mask_to_bbox(final_mask)
        if final_box is None:
            final_mask = base_mask.astype(np.uint8)
            final_box = prompt_box

        regions.append(
            CropRegion(
                part=part,
                box=final_box,
                score=max(det_score, sam_result.score),
                detector_backend=detector_backend,
                segmentation_backend=sam_result.backend,
                mask=final_mask.astype(np.uint8),
                source=source_backend,
            )
        )

    debug = {
        "detector_backend": detector_backend,
        "detections_count": len(detections),
        "detected_labels": [d.label for d in detections],
        "parsing_labels": id2label,
        "person_box": list(person_box) if person_box else None,
    }
    return regions, debug
