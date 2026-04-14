from __future__ import annotations

from typing import Any


def refine_results(results: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    GPT hook placeholder.

    Keep this file intentionally empty for now so the pipeline shape is:
    YOLO -> Parsing -> SAM -> CLIP -> GPT(HOOK)
    """
    return results
