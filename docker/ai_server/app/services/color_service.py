from __future__ import annotations

import colorsys

import numpy as np
from PIL import Image

from app.schemas.inference import ColorBreakdown


_COLOR_TABLE: dict[str, tuple[int, int, int]] = {
    "black": (20, 20, 20),
    "white": (245, 245, 245),
    "gray": (128, 128, 128),
    "red": (220, 50, 47),
    "orange": (230, 126, 34),
    "yellow": (241, 196, 15),
    "green": (46, 204, 113),
    "mint": (26, 188, 156),
    "blue": (52, 152, 219),
    "navy": (44, 62, 80),
    "purple": (155, 89, 182),
    "pink": (233, 30, 99),
    "brown": (141, 110, 99),
    "beige": (220, 198, 160),
}


def _to_rgba_array(image: Image.Image) -> np.ndarray:
    return np.asarray(image.convert("RGBA"), dtype=np.uint8)


def _local_mask(mask: np.ndarray | None, image_size: tuple[int, int]) -> np.ndarray | None:
    if mask is None:
        return None
    if mask.shape != (image_size[1], image_size[0]):
        raise ValueError("mask shape must match image size")
    return mask.astype(bool)


def _collect_pixels(image: Image.Image, mask: np.ndarray | None = None) -> np.ndarray:
    rgba = _to_rgba_array(image)
    alpha_mask = rgba[..., 3] > 0
    valid_mask = _local_mask(mask, image.size)
    if valid_mask is None:
        valid_mask = alpha_mask
    else:
        valid_mask = valid_mask & alpha_mask

    pixels = rgba[..., :3][valid_mask]
    if len(pixels) == 0:
        return np.zeros((0, 3), dtype=np.uint8)
    return pixels


def _filter_pixels(pixels: np.ndarray) -> np.ndarray:
    if len(pixels) == 0:
        return pixels

    non_padding = np.any(pixels > 8, axis=1)
    pixels = pixels[non_padding]
    if len(pixels) == 0:
        return pixels

    return pixels


def _classify_color(pixel: np.ndarray) -> str:
    r, g, b = [int(x) for x in pixel]
    rn, gn, bn = r / 255.0, g / 255.0, b / 255.0
    h, s, v = colorsys.rgb_to_hsv(rn, gn, bn)

    if v <= 0.12:
        return "black"
    if s <= 0.12 and v >= 0.92:
        return "white"
    if s <= 0.15:
        return "gray"
    if v >= 0.75 and s <= 0.28 and 25 <= r - b <= 80 and abs(r - g) <= 45:
        return "beige"
    if 15 <= h * 360 <= 40 and s >= 0.45 and v >= 0.25:
        return "brown" if v < 0.72 else "orange"
    if 40 <= h * 360 <= 68:
        return "yellow"
    if 68 < h * 360 <= 170:
        return "mint" if h * 360 > 140 else "green"
    if 170 < h * 360 <= 255:
        return "navy" if v < 0.45 else "blue"
    if 255 < h * 360 <= 315:
        return "purple" if h * 360 < 295 else "pink"
    return "red"


def extract_color_breakdown(image: Image.Image, mask: np.ndarray | None = None) -> ColorBreakdown:
    pixels = _filter_pixels(_collect_pixels(image, mask))
    if len(pixels) == 0:
        return ColorBreakdown(dominant="unknown", palette=[], ratios={})

    sampled = pixels if len(pixels) <= 20000 else pixels[np.linspace(0, len(pixels) - 1, 20000).astype(int)]
    labels = [_classify_color(pixel) for pixel in sampled]

    counts: dict[str, int] = {}
    for label in labels:
        counts[label] = counts.get(label, 0) + 1

    total = sum(counts.values()) or 1
    sorted_items = sorted(counts.items(), key=lambda item: item[1], reverse=True)
    palette = [name for name, _ in sorted_items[:5]]
    ratios = {name: round(count / total, 4) for name, count in sorted_items[:5]}
    dominant = sorted_items[0][0] if sorted_items else "unknown"
    return ColorBreakdown(dominant=dominant, palette=palette, ratios=ratios)
