from __future__ import annotations

from dataclasses import dataclass

import cv2
import numpy as np
from PIL import Image

from app.core.config import settings
from app.services.model_runtime import registry


@dataclass
class SamRefineResult:
    mask: np.ndarray
    backend: str
    score: float


def mask_to_bbox(mask: np.ndarray) -> tuple[int, int, int, int] | None:
    if mask is None or mask.ndim != 2 or not mask.any():
        return None
    ys, xs = np.where(mask > 0)
    if len(xs) == 0 or len(ys) == 0:
        return None
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def apply_mask_to_crop(image: Image.Image, box: tuple[int, int, int, int], mask: np.ndarray) -> Image.Image:
    left, top, right, bottom = box
    rgba = np.asarray(image.convert("RGBA"), dtype=np.uint8).copy()
    local_mask = mask[top:bottom, left:right]
    if local_mask.size == 0:
        return Image.new("RGBA", (1, 1), (0, 0, 0, 0))

    crop = rgba[top:bottom, left:right].copy()
    alpha = (local_mask.astype(np.uint8) * 255)
    feather = max(0, int(settings.EDGE_FEATHER_RADIUS))
    if feather > 0:
        k = feather * 2 + 1
        alpha = cv2.GaussianBlur(alpha, (k, k), 0)
    crop[..., 3] = alpha
    crop[alpha == 0] = (0, 0, 0, 0)
    return Image.fromarray(crop, mode="RGBA")


def _expand_box(box: tuple[int, int, int, int], shape: tuple[int, int], ratio: float) -> tuple[int, int, int, int]:
    h, w = shape
    x1, y1, x2, y2 = box
    dx = int(round((x2 - x1) * ratio))
    dy = int(round((y2 - y1) * ratio))
    return max(0, x1 - dx), max(0, y1 - dy), min(w, x2 + dx), min(h, y2 + dy)


def _sample_positive_points(mask: np.ndarray, max_points: int) -> np.ndarray:
    if not mask.any() or max_points <= 0:
        return np.zeros((0, 2), dtype=np.int32)

    work = mask.astype(np.uint8)
    dist = cv2.distanceTransform(work, cv2.DIST_L2, 5)
    ys, xs = np.where(work > 0)
    if len(xs) == 0:
        return np.zeros((0, 2), dtype=np.int32)

    scores = dist[ys, xs]
    order = np.argsort(scores)[::-1]
    coords = np.stack([xs, ys], axis=1)[order]

    selected: list[np.ndarray] = []
    min_sep = max(6, int(round(np.sqrt(mask.sum()) / 18)))
    for pt in coords:
        if all(np.linalg.norm(pt - prev) >= min_sep for prev in selected):
            selected.append(pt)
        if len(selected) >= max_points:
            break

    if not selected:
        selected.append(coords[0])

    return np.asarray(selected, dtype=np.int32)


def _sample_negative_points(mask: np.ndarray, ring_width: int) -> np.ndarray:
    if not mask.any():
        return np.zeros((0, 2), dtype=np.int32)

    kernel = np.ones((max(3, ring_width), max(3, ring_width)), np.uint8)
    dilated = cv2.dilate(mask.astype(np.uint8), kernel, iterations=1).astype(bool)
    ring = dilated & ~mask.astype(bool)
    ys, xs = np.where(ring)
    if len(xs) == 0:
        return np.zeros((0, 2), dtype=np.int32)

    step = max(1, len(xs) // 8)
    coords = np.stack([xs[::step], ys[::step]], axis=1)
    return coords[:8].astype(np.int32)


def _postprocess(mask: np.ndarray) -> np.ndarray:
    mask_u8 = (mask > 0).astype(np.uint8) * 255
    kernel = np.ones((5, 5), np.uint8)
    mask_u8 = cv2.medianBlur(mask_u8, 5)
    mask_u8 = cv2.morphologyEx(mask_u8, cv2.MORPH_CLOSE, kernel)
    mask_u8 = cv2.morphologyEx(mask_u8, cv2.MORPH_OPEN, kernel)
    mask_u8 = cv2.GaussianBlur(mask_u8, (5, 5), 0)
    return (mask_u8 >= 127).astype(np.uint8)


def _mask_quality(mask: np.ndarray, prompt_box: tuple[int, int, int, int], init_mask: np.ndarray | None = None) -> tuple[float, float]:
    box_area = max(1, (prompt_box[2] - prompt_box[0]) * (prompt_box[3] - prompt_box[1]))
    fill_ratio = float(mask.sum()) / float(box_area)
    iou = 0.0
    if init_mask is not None and init_mask.any():
        inter = float(((mask > 0) & (init_mask > 0)).sum())
        union = float(((mask > 0) | (init_mask > 0)).sum()) or 1.0
        iou = inter / union
    return fill_ratio, iou


def _run_sam_predict(predictor, input_box: np.ndarray, points: np.ndarray | None = None, labels: np.ndarray | None = None):
    kwargs = {"box": input_box, "multimask_output": True}
    if points is not None and len(points) > 0:
        kwargs["point_coords"] = points.astype(np.float32)
        kwargs["point_labels"] = labels.astype(np.int32)
    masks, scores, _ = predictor.predict(**kwargs)
    idx = int(np.argmax(scores))
    return masks[idx].astype(np.uint8), float(scores[idx])


def refine_mask_with_sam(
    image: Image.Image,
    prompt_box: tuple[int, int, int, int],
    initial_mask: np.ndarray | None = None,
) -> SamRefineResult:
    if not settings.ENABLE_SAM_REFINEMENT:
        fallback = initial_mask.astype(np.uint8) if initial_mask is not None else np.zeros(image.size[::-1], dtype=np.uint8)
        return SamRefineResult(mask=fallback, backend="sam:disabled", score=0.0)

    registry.ensure_sam_ready()
    predictor = registry.sam_predictor

    image_rgb = np.asarray(image.convert("RGB"), dtype=np.uint8)
    predictor.set_image(image_rgb)

    x1, y1, x2, y2 = prompt_box
    input_box = np.array([x1, y1, x2, y2], dtype=np.float32)

    pos = _sample_positive_points(initial_mask.astype(bool), int(settings.SAM_POINTS_PER_PART)) if initial_mask is not None and initial_mask.any() else np.zeros((0, 2), dtype=np.int32)
    neg = _sample_negative_points(initial_mask.astype(bool), int(settings.SAM_NEGATIVE_RING_WIDTH)) if initial_mask is not None and initial_mask.any() else np.zeros((0, 2), dtype=np.int32)

    points = pos
    labels = np.ones((len(pos),), dtype=np.int32)
    if len(neg) > 0:
        points = np.concatenate([pos, neg], axis=0)
        labels = np.concatenate([np.ones((len(pos),), dtype=np.int32), np.zeros((len(neg),), dtype=np.int32)], axis=0)

    best_mask, best_score = _run_sam_predict(predictor, input_box, points if len(points) else None, labels if len(points) else None)
    best_box = prompt_box
    best_fill, best_iou = _mask_quality(best_mask, prompt_box, initial_mask)

    needs_retry = (
        best_fill < settings.SAM_MIN_FILL_RATIO
        or best_fill > settings.SAM_MAX_FILL_RATIO
        or (initial_mask is not None and initial_mask.any() and best_iou < settings.SAM_MIN_IOU_WITH_INIT)
    )

    if needs_retry:
        retry_box = _expand_box(prompt_box, best_mask.shape, settings.SAM_RETRY_EXPAND_RATIO)
        retry_np = np.array(retry_box, dtype=np.float32)

        retry_mask, retry_score = _run_sam_predict(predictor, retry_np, points if len(points) else None, labels if len(points) else None)
        retry_fill, retry_iou = _mask_quality(retry_mask, retry_box, initial_mask)

        retry_better = False
        if initial_mask is not None and initial_mask.any():
            retry_better = (retry_iou > best_iou) or (retry_iou == best_iou and retry_score >= best_score)
        else:
            retry_better = retry_score >= best_score

        if retry_better:
            best_mask, best_score, best_box = retry_mask, retry_score, retry_box
            best_fill, best_iou = retry_fill, retry_iou

    gate = np.zeros(best_mask.shape, dtype=np.uint8)
    bx1, by1, bx2, by2 = best_box
    gate[by1:by2, bx1:bx2] = 1
    if initial_mask is not None and initial_mask.any():
        dilated = cv2.dilate(initial_mask.astype(np.uint8), np.ones((11, 11), np.uint8), iterations=1)
        gate = ((gate > 0) | (dilated > 0)).astype(np.uint8)

    refined = (best_mask.astype(np.uint8) & gate).astype(np.uint8)
    if refined.sum() < max(int(settings.SAM_MIN_MASK_AREA), 16):
        refined = best_mask.astype(np.uint8)

    refined = _postprocess(refined)
    return SamRefineResult(mask=refined, backend=f"sam:{settings.SAM_MODEL_TYPE}", score=best_score)
