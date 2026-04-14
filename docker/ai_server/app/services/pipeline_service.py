from __future__ import annotations

from pathlib import Path
from time import perf_counter

from fastapi import HTTPException, status

from app.core.config import settings
from app.schemas.inference import (
    AnalyzeBatchResponse,
    AnalyzeClothResponse,
    BatchInputPayload,
    BoundingBox,
    ParsePersonBatchResponse,
    ParsePersonResponse,
    ParsedItem,
)
from app.services.gpt_service import refine_results
from app.services.image_io import open_image, read_payload_path, save_pil_image
from app.services.item_service import analyze_item_image
from app.services.model_runtime import registry
from app.services.parser_service import crop_image, parse_person_regions


PART_TO_CATEGORY = {
    "hat": "accessory",
    "top": "top",
    "bottom": "bottom",
    "outer": "outer",
    "dress": "dress",
    "shoes": "shoes",
    "socks": "accessory",
    "accessory": "accessory",
}


def analyze_single_cloth(path: Path, filename_hint: str | None = None) -> AnalyzeClothResponse:
    registry.counters.analyze_calls += 1
    started = perf_counter()

    image = open_image(path)
    result = analyze_item_image(
        image=image,
        source_name=filename_hint or path.name,
        artifact_stem=path.stem,
    )

    result.debug["elapsed_ms"] = round((perf_counter() - started) * 1000, 2)
    result.debug["source_path"] = str(path)
    result.debug["pipeline"] = "CLIP"
    return result


def analyze_cloth_batch(payload: BatchInputPayload) -> AnalyzeBatchResponse:
    registry.counters.batch_calls += 1
    items: list[AnalyzeClothResponse] = []
    started = perf_counter()

    for item in payload.items:
        path = read_payload_path(item)
        items.append(analyze_single_cloth(path=path, filename_hint=item.filename_hint or path.name))

    return AnalyzeBatchResponse(
        items=items,
        debug={
            "count": len(items),
            "elapsed_ms": round((perf_counter() - started) * 1000, 2),
        },
    )


def _artifact_stem(path: Path, filename_hint: str | None = None) -> str:
    if filename_hint:
        return Path(filename_hint).stem or path.stem
    return path.stem


def analyze_person(path: Path, filename_hint: str | None = None) -> ParsePersonResponse:
    if not settings.ENABLE_PERSON_PIPELINE:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Person pipeline disabled")

    registry.counters.parse_calls += 1
    started = perf_counter()

    image = open_image(path)
    regions, parser_debug = parse_person_regions(image)

    parsed_items: list[ParsedItem] = []
    artifact_paths: dict[str, str] = {}
    base_stem = _artifact_stem(path, filename_hint)

    for index, region in enumerate(regions):
        if region.mask is None:
            continue

        left, top, right, bottom = region.box
        crop = crop_image(image, region.box, region.mask)
        local_mask = region.mask[top:bottom, left:right]
        crop_path = save_pil_image(crop, filename_prefix=f"{base_stem}_{region.part}_{index}")
        artifact_paths[f"{region.part}_{index}"] = str(crop_path)

        item_result = analyze_item_image(
            image=crop,
            source_name=f"{filename_hint or path.name}:{region.part}:{index}",
            artifact_stem=f"{base_stem}_{region.part}_{index}",
            part_hint=PART_TO_CATEGORY.get(region.part, region.part),
            local_mask=local_mask,
        )

        parsed_items.append(
            ParsedItem(
                part=region.part,
                category=item_result.category,
                subcategory=item_result.subcategory,
                detail_tag=item_result.detail_tag,
                color=item_result.color,
                color_breakdown=item_result.color_breakdown,
                season=item_result.season,
                style_tag=item_result.style_tag,
                thickness_level=item_result.thickness_level,
                confidence=item_result.confidence,
                attributes=item_result.attributes,
                crop_path=str(crop_path),
                crop_filename=Path(crop_path).name,
                crop_width=crop.width,
                crop_height=crop.height,
                bbox=BoundingBox(left=left, top=top, right=right, bottom=bottom),
                embedding=item_result.embedding,
                artifact_paths=item_result.artifact_paths,
                debug={
                    **item_result.debug,
                    "pipeline": "YOLO->Parsing->SAM(retry)->CLIP(retry)->GPT(HOOK)",
                    "region_source": region.source,
                    "region_score": region.score,
                    "detector_backend": region.detector_backend,
                    "segmentation_backend": region.segmentation_backend,
                    "mask_pixels": int(region.mask.sum()),
                },
            )
        )

    refined = refine_results([
        {
            "part": item.part,
            "category": item.category,
            "subcategory": item.subcategory,
            "detail_tag": item.detail_tag,
            "color": item.color,
            "confidence": item.confidence,
        }
        for item in parsed_items
    ])

    elapsed_ms = round((perf_counter() - started) * 1000, 2)
    return ParsePersonResponse(
        items=parsed_items,
        artifact_paths=artifact_paths,
        debug={
            "source_path": str(path),
            "filename_hint": filename_hint,
            "elapsed_ms": elapsed_ms,
            "parser": parser_debug,
            "items_count": len(parsed_items),
            "gpt_hook_applied": bool(refined is not None),
        },
    )


def analyze_person_batch(payload: BatchInputPayload) -> ParsePersonBatchResponse:
    registry.counters.batch_calls += 1
    responses: list[ParsePersonResponse] = []
    started = perf_counter()

    for item in payload.items:
        path = read_payload_path(item)
        responses.append(analyze_person(path=path, filename_hint=item.filename_hint or path.name))

    return ParsePersonBatchResponse(
        items=responses,
        debug={
            "count": len(responses),
            "elapsed_ms": round((perf_counter() - started) * 1000, 2),
        },
    )
