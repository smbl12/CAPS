from __future__ import annotations

from dataclasses import dataclass

from PIL import Image

from app.core.config import settings
from app.services.model_runtime import registry


@dataclass
class DetectionBox:
    label: str
    score: float
    box: tuple[int, int, int, int]
    raw_label: str


_DIRECT_LABEL_MAP = {
    "shirt": "top", "t shirt": "top", "tshirt": "top", "top": "top", "blouse": "top",
    "hoodie": "top", "sweater": "top", "sweatshirt": "top", "tank top": "top", "jersey": "top",
    "coat": "outer", "jacket": "outer", "outer": "outer", "cardigan": "outer", "blazer": "outer", "windbreaker": "outer",
    "pants": "bottom", "trousers": "bottom", "jeans": "bottom", "shorts": "bottom", "skirt": "bottom",
    "bottom": "bottom", "leggings": "bottom", "dress": "dress",
    "shoe": "shoes", "shoes": "shoes", "sneaker": "shoes", "sneakers": "shoes", "boot": "shoes",
    "boots": "shoes", "heel": "shoes", "heels": "shoes", "sandals": "shoes",
    "bag": "accessory", "handbag": "accessory", "backpack": "accessory", "suitcase": "accessory",
    "hat": "hat", "cap": "hat", "beanie": "hat",
    "belt": "accessory", "scarf": "accessory", "sock": "socks", "socks": "socks",
    "tie": "accessory",
}


def _norm_name(name: str) -> str:
    return name.strip().lower().replace("_", " ").replace("-", " ")


def _area(box: tuple[int, int, int, int]) -> int:
    return max(0, box[2] - box[0]) * max(0, box[3] - box[1])


def _iou(a: tuple[int, int, int, int], b: tuple[int, int, int, int]) -> float:
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b
    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    iw, ih = max(0, ix2 - ix1), max(0, iy2 - iy1)
    inter = iw * ih
    union = _area(a) + _area(b) - inter
    return inter / union if union > 0 else 0.0


def _dedupe(boxes: list[DetectionBox], iou_thr: float = 0.65) -> list[DetectionBox]:
    kept: list[DetectionBox] = []
    for box in sorted(boxes, key=lambda x: (x.score, _area(x.box)), reverse=True):
        if any(box.label == prev.label and _iou(box.box, prev.box) >= iou_thr for prev in kept):
            continue
        kept.append(box)
    return kept


def detect_person_items(image: Image.Image) -> tuple[list[DetectionBox], str]:
    registry.ensure_detector_ready()
    model = registry.detector_model
    results = model.predict(
        image,
        verbose=False,
        conf=settings.YOLO_CONFIDENCE,
        iou=settings.YOLO_IOU,
        max_det=settings.YOLO_MAX_DETECTIONS,
        device=str(registry.torch_device),
    )
    output: list[DetectionBox] = []
    backend_name = f"ultralytics:{settings.DETECTOR_MODEL_ID}"
    if not results:
        return output, backend_name

    result = results[0]
    names = result.names if hasattr(result, "names") else {}
    if not hasattr(result, "boxes") or result.boxes is None:
        return output, backend_name

    boxes_xyxy = result.boxes.xyxy.detach().cpu().numpy().tolist()
    confidences = result.boxes.conf.detach().cpu().numpy().tolist() if getattr(result.boxes, "conf", None) is not None else [0.0] * len(boxes_xyxy)
    classes = result.boxes.cls.detach().cpu().numpy().tolist() if getattr(result.boxes, "cls", None) is not None else [None] * len(boxes_xyxy)

    w_img, h_img = image.size
    for xyxy, score, cls_id in zip(boxes_xyxy, confidences, classes):
        raw_label = _norm_name(str(names.get(int(cls_id), cls_id))) if cls_id is not None else "unknown"
        mapped = None
        for key, value in _DIRECT_LABEL_MAP.items():
            if key == raw_label or key in raw_label:
                mapped = value
                break
        if mapped is None and raw_label in settings.person_class_names:
            mapped = "person"
        if mapped is None:
            continue

        left, top, right, bottom = [int(round(v)) for v in xyxy]
        if right <= left or bottom <= top:
            continue
        bw, bh = right - left, bottom - top
        if bw < settings.MIN_REGION_SIDE or bh < settings.MIN_REGION_SIDE:
            continue

        rel_area = _area((left, top, right, bottom)) / float(max(1, w_img * h_img))
        if mapped in {"hat", "socks"} and rel_area > 0.20:
            continue
        if mapped in {"top", "bottom", "outer", "dress"} and rel_area < 0.005:
            continue
        if mapped == "person" and rel_area < 0.03:
            continue

        output.append(DetectionBox(label=mapped, score=float(score), box=(left, top, right, bottom), raw_label=raw_label))

    output = _dedupe(output)

    person_boxes = [x for x in output if x.label == "person"]
    non_person_boxes = [x for x in output if x.label != "person"]
    person_boxes.sort(key=lambda x: (x.score, _area(x.box)), reverse=True)
    non_person_boxes.sort(key=lambda x: (x.score, _area(x.box)), reverse=True)
    if settings.PERSON_MAX_INSTANCES > 0:
        person_boxes = person_boxes[: settings.PERSON_MAX_INSTANCES]
    return person_boxes + non_person_boxes, backend_name
