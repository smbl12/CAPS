from __future__ import annotations

from PIL import Image

from app.schemas.inference import AttributePayload


def infer_attributes(image: Image.Image, category: str, subcategory: str | None = None) -> AttributePayload:
    width, height = image.size
    aspect = width / height if height else 1.0
    sleeve = None
    length = None
    neckline = None
    opening = None
    fit = 'regular'
    material = 'woven'
    pattern = 'solid'

    if category == 'top':
        sleeve = 'long' if height > width else 'short'
        neckline = 'hooded' if (subcategory or '').lower() == 'hoodie' else 'round'
        material = 'knit' if (subcategory or '').lower() in {'hoodie', 'knit', 'sweatshirt'} else 'woven'
    elif category == 'outer':
        sleeve = 'long'
        opening = 'zip' if (subcategory or '').lower() in {'jacket', 'padding', 'windbreaker'} else 'open-front'
        material = 'technical' if (subcategory or '').lower() in {'padding', 'windbreaker'} else 'woven'
    elif category == 'bottom':
        length = 'full' if aspect < 0.9 else 'short'
        fit = 'slim' if aspect < 0.55 else 'regular'
        material = 'denim' if (subcategory or '').lower() == 'jeans' else 'woven'
    elif category == 'dress':
        length = 'midi' if height > width * 1.2 else 'mini'
        neckline = 'round'
    elif category == 'shoes':
        opening = 'lace' if (subcategory or '').lower() in {'sneakers', 'boots'} else 'slip-on'
        material = 'leather' if (subcategory or '').lower() in {'loafers', 'boots'} else 'mesh'

    return AttributePayload(
        pattern=pattern,
        material=material,
        fit=fit,
        sleeve_length=sleeve,
        neckline=neckline,
        length=length,
        opening_type=opening,
    )
