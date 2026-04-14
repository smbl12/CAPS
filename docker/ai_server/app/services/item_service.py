from __future__ import annotations

import numpy as np
from PIL import Image

from app.schemas.inference import AnalyzeClothResponse
from app.services.attribute_service import infer_attributes
from app.services.classifier_service import classify_cloth_image
from app.services.color_service import extract_color_breakdown
from app.services.embedding_service import embed_image
from app.services.image_io import save_debug_bundle
from app.services.taxonomy_service import part_to_fallback_label, taxonomy_from_label


def _flatten_rgba_to_white(image: Image.Image) -> Image.Image:
    if image.mode != 'RGBA':
        return image.convert('RGB')
    background = Image.new('RGB', image.size, (255, 255, 255))
    background.paste(image, mask=image.getchannel('A'))
    return background


def analyze_item_image(
    image: Image.Image,
    source_name: str | None = None,
    artifact_stem: str | None = None,
    part_hint: str | None = None,
    local_mask: np.ndarray | None = None,
) -> AnalyzeClothResponse:
    visual_image = _flatten_rgba_to_white(image)
    classification = classify_cloth_image(image=visual_image, filename_hint=source_name, part_hint=part_hint)
    chosen_label = classification.label
    if part_hint and classification.score < 0.22:
        chosen_label = part_to_fallback_label(part_hint) or chosen_label
    taxonomy = taxonomy_from_label(chosen_label)
    colors = extract_color_breakdown(image, mask=local_mask)
    embedding = embed_image(visual_image)
    attributes = infer_attributes(image=visual_image, category=taxonomy.category, subcategory=taxonomy.subcategory)
    artifact_paths = save_debug_bundle(image=image, stem=artifact_stem or "cloth")
    return AnalyzeClothResponse(
        category=taxonomy.category,
        subcategory=taxonomy.subcategory,
        detail_tag=taxonomy.detail_tag,
        color=colors.dominant,
        color_breakdown=colors,
        season=taxonomy.season,
        style_tag=taxonomy.style_tag,
        thickness_level=taxonomy.thickness_level,
        confidence=classification.score,
        attributes=attributes,
        embedding=embedding,
        artifact_paths=artifact_paths,
        debug={
            "filename_hint": source_name,
            "part_hint": part_hint,
            "classifier_backend": classification.backend,
            "classifier_scores": classification.scores,
            "image_size": list(image.size),
            "mask_applied": bool(local_mask is not None),
        },
    )
