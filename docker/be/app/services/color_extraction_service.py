from pathlib import Path
from urllib.parse import urlparse

import numpy as np
from PIL import Image

from app.core.config import settings


COLOR_PALETTE = {
    "black": np.array([25, 25, 25]),
    "white": np.array([235, 235, 235]),
    "gray": np.array([128, 128, 128]),
    "navy": np.array([35, 50, 95]),
    "blue": np.array([60, 110, 190]),
    "beige": np.array([210, 190, 150]),
    "brown": np.array([120, 80, 50]),
    "red": np.array([180, 45, 45]),
    "green": np.array([70, 130, 70]),
}


def _image_url_to_local_path(image_url: str) -> Path:
    parsed = urlparse(image_url)
    filename = Path(parsed.path).name
    return Path(settings.UPLOAD_DIR) / filename


def _nearest_color_name(rgb: np.ndarray) -> str:
    min_name = "gray"
    min_dist = float("inf")

    for name, ref_rgb in COLOR_PALETTE.items():
        dist = np.linalg.norm(rgb - ref_rgb)
        if dist < min_dist:
            min_dist = dist
            min_name = name

    return min_name


def extract_dominant_color(image_url: str, mask_image: Image.Image | None = None) -> str | None:
    local_path = _image_url_to_local_path(image_url)
    if not local_path.exists():
        return None

    image = Image.open(local_path).convert("RGB")
    image_np = np.array(image)

    if mask_image is not None:
        mask_resized = mask_image.resize(image.size).convert("L")
        mask_np = np.array(mask_resized) > 0
        pixels = image_np[mask_np]
        if pixels.size == 0:
            pixels = image_np.reshape(-1, 3)
    else:
        pixels = image_np.reshape(-1, 3)

    if len(pixels) == 0:
        return None

    quantized = (pixels // 32) * 32
    uniq, counts = np.unique(quantized, axis=0, return_counts=True)
    dominant_rgb = uniq[counts.argmax()].astype(float)

    return _nearest_color_name(dominant_rgb)
