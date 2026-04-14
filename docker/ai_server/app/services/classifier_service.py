from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache

from PIL import Image, ImageOps

from app.core.config import settings
from app.services.model_runtime import registry
from app.services.taxonomy_service import CATEGORY_LABELS, infer_label_from_filename, part_to_fallback_label


@dataclass
class ClassificationResult:
    label: str | None
    score: float
    backend: str
    scores: dict[str, float]


PROMPT_TEMPLATES = [
    "a studio fashion photo of a {label}",
    "a clothing catalog photo of a {label}",
    "a cropped image of a {label}",
    "a clean product cutout of a {label}",
]

PART_LABELS: dict[str, list[str]] = {
    "top": ["t-shirt", "shirt", "blouse", "hoodie", "sweatshirt", "tank top", "polo shirt", "knit top"],
    "bottom": ["jeans", "slacks", "shorts", "skirt", "leggings", "jogger pants"],
    "outer": ["jacket", "coat", "cardigan", "padding jacket", "blazer", "windbreaker"],
    "dress": ["dress", "one-piece dress"],
    "shoes": ["sneakers", "boots", "loafers", "heels", "sandals"],
    "accessory": ["hat", "cap", "bag", "belt", "scarf"],
}

_LABEL_TO_CATEGORY: dict[str, str] = {}
for category, group in CATEGORY_LABELS.items():
    for label in group:
        _LABEL_TO_CATEGORY[label] = category


def _flatten_rgba_to_white(image: Image.Image) -> Image.Image:
    if image.mode != "RGBA":
        return image.convert("RGB")
    background = Image.new("RGB", image.size, (255, 255, 255))
    background.paste(image, mask=image.getchannel("A"))
    return background


def _center_pad_square(image: Image.Image, size: int = 224) -> Image.Image:
    image = _flatten_rgba_to_white(image)
    thumb = image.copy()
    thumb.thumbnail((size, size), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (size, size), (255, 255, 255))
    x = (size - thumb.width) // 2
    y = (size - thumb.height) // 2
    canvas.paste(thumb, (x, y))
    return canvas


@lru_cache(maxsize=8)
def _get_text_features(model_id: str):
    registry.ensure_zero_shot_ready()
    torch = registry.torch
    processor = registry.zero_shot_processor or registry.clip_processor
    model = registry.zero_shot_model or registry.clip_model
    device = registry.torch_device

    labels = sorted(set(sum(PART_LABELS.values(), [])))
    text_embeddings = {}
    for label in labels:
        prompts = [template.format(label=label) for template in PROMPT_TEMPLATES]
        inputs = processor(text=prompts, return_tensors="pt", padding=True)
        inputs = {k: v.to(device) for k, v in inputs.items()}
        with torch.inference_mode():
            features = model.get_text_features(**inputs)
            features = features / features.norm(dim=-1, keepdim=True)
            mean_feature = features.mean(dim=0)
            mean_feature = mean_feature / mean_feature.norm(dim=-1, keepdim=True)
        text_embeddings[label] = mean_feature
    return text_embeddings


def _candidate_labels(part_hint: str | None) -> list[str]:
    if part_hint and part_hint in PART_LABELS:
        return PART_LABELS[part_hint]
    labels = sorted(set(sum(PART_LABELS.values(), [])))
    return labels


def _score_labels(image: Image.Image, labels: list[str]) -> dict[str, float]:
    registry.ensure_zero_shot_ready()
    torch = registry.torch
    processor = registry.zero_shot_processor or registry.clip_processor
    model = registry.zero_shot_model or registry.clip_model
    device = registry.torch_device

    inputs = processor(images=image, return_tensors="pt")
    pixel_values = inputs["pixel_values"].to(device)

    with torch.inference_mode():
        image_features = model.get_image_features(pixel_values=pixel_values)
        image_features = image_features / image_features.norm(dim=-1, keepdim=True)

    all_text_features = _get_text_features(settings.ZERO_SHOT_MODEL_ID)
    logits = {}
    for label in labels:
        text_feature = all_text_features[label]
        score = (100.0 * image_features[0] @ text_feature.T).item()
        logits[label] = float(score)

    logit_tensor = torch.tensor(list(logits.values()), dtype=torch.float32)
    probs = logit_tensor.softmax(dim=0).tolist()
    return {label: float(prob) for label, prob in zip(logits.keys(), probs)}


def _top2_gap(scores: dict[str, float]) -> float:
    ordered = sorted(scores.values(), reverse=True)
    if len(ordered) < 2:
        return 1.0
    return float(ordered[0] - ordered[1])


def classify_cloth_image(image: Image.Image, filename_hint: str | None = None, part_hint: str | None = None) -> ClassificationResult:
    if not settings.ENABLE_ZERO_SHOT:
        fallback = infer_label_from_filename(filename_hint) or part_to_fallback_label(part_hint)
        return ClassificationResult(
            label=fallback,
            score=1.0 if fallback else 0.0,
            backend="fallback:disabled-zero-shot",
            scores={fallback: 1.0} if fallback else {},
        )

    labels = _candidate_labels(part_hint)
    visual_image = _flatten_rgba_to_white(image)
    padded = _center_pad_square(image)

    scores_a = _score_labels(visual_image, labels)
    scores_b = _score_labels(padded, labels)

    merged = {label: (scores_a.get(label, 0.0) + scores_b.get(label, 0.0)) / 2.0 for label in labels}

    hinted = infer_label_from_filename(filename_hint)
    if hinted and hinted in merged:
        merged[hinted] += 0.08

    total = sum(merged.values()) or 1.0
    merged = {label: value / total for label, value in merged.items()}

    best_label = max(merged, key=merged.get)
    best_score = float(merged[best_label])
    gap = _top2_gap(merged)

    if (best_score < settings.CLASSIFIER_SECOND_PASS_THRESHOLD or gap < settings.CLASSIFIER_MARGIN_THRESHOLD) and part_hint:
        narrowed = _candidate_labels(part_hint)
        if hinted and hinted in narrowed:
            narrowed = [hinted] + [x for x in narrowed if x != hinted]
        merged2 = _score_labels(ImageOps.autocontrast(padded), narrowed)
        total2 = sum(merged2.values()) or 1.0
        merged2 = {label: value / total2 for label, value in merged2.items()}
        best2 = max(merged2, key=merged2.get)
        if merged2[best2] >= best_score:
            merged = merged2
            best_label = best2
            best_score = float(merged2[best2])

    sorted_scores = dict(sorted(merged.items(), key=lambda x: x[1], reverse=True)[: settings.CLASSIFIER_TOPK])
    return ClassificationResult(
        label=best_label,
        score=best_score,
        backend=f"transformers:{settings.ZERO_SHOT_MODEL_ID}",
        scores=sorted_scores,
    )
