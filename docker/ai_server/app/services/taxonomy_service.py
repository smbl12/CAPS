from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class TaxonomyRule:
    category: str
    subcategory: str
    detail_tag: str
    season: str
    style_tag: str
    thickness_level: int


CATEGORY_LABELS: dict[str, list[str]] = {
    'top': ['t-shirt', 'shirt', 'blouse', 'knit top', 'hoodie', 'sweatshirt', 'tank top', 'polo shirt'],
    'bottom': ['jeans', 'slacks', 'shorts', 'skirt', 'leggings', 'jogger pants'],
    'outer': ['jacket', 'coat', 'cardigan', 'padding jacket', 'blazer', 'windbreaker'],
    'dress': ['dress', 'one-piece dress'],
    'shoes': ['sneakers', 'boots', 'loafers', 'heels', 'sandals'],
    'accessory': ['hat', 'cap', 'bag', 'belt', 'scarf'],
}


DEFAULT_RULES: dict[str, TaxonomyRule] = {
    't-shirt': TaxonomyRule('top', 'tshirt', 'short sleeve tee', 'summer', 'casual', 1),
    'shirt': TaxonomyRule('top', 'shirt', 'button shirt', 'spring', 'formal', 2),
    'blouse': TaxonomyRule('top', 'blouse', 'blouse', 'spring', 'feminine', 2),
    'knit top': TaxonomyRule('top', 'knit', 'knit top', 'winter', 'casual', 3),
    'hoodie': TaxonomyRule('top', 'hoodie', 'hoodie', 'winter', 'casual', 4),
    'sweatshirt': TaxonomyRule('top', 'sweatshirt', 'sweatshirt', 'fall', 'casual', 3),
    'tank top': TaxonomyRule('top', 'sleeveless', 'tank top', 'summer', 'casual', 1),
    'polo shirt': TaxonomyRule('top', 'polo', 'polo shirt', 'summer', 'smart casual', 2),
    'jeans': TaxonomyRule('bottom', 'jeans', 'denim pants', 'all', 'casual', 3),
    'slacks': TaxonomyRule('bottom', 'slacks', 'slacks', 'all', 'formal', 2),
    'shorts': TaxonomyRule('bottom', 'shorts', 'shorts', 'summer', 'casual', 1),
    'skirt': TaxonomyRule('bottom', 'skirt', 'skirt', 'spring', 'feminine', 2),
    'leggings': TaxonomyRule('bottom', 'leggings', 'leggings', 'winter', 'sporty', 2),
    'jogger pants': TaxonomyRule('bottom', 'jogger', 'jogger pants', 'fall', 'sporty', 2),
    'jacket': TaxonomyRule('outer', 'jacket', 'jacket', 'fall', 'casual', 3),
    'coat': TaxonomyRule('outer', 'coat', 'coat', 'winter', 'formal', 5),
    'cardigan': TaxonomyRule('outer', 'cardigan', 'cardigan', 'spring', 'casual', 2),
    'padding jacket': TaxonomyRule('outer', 'padding', 'puffer jacket', 'winter', 'casual', 5),
    'blazer': TaxonomyRule('outer', 'blazer', 'blazer', 'spring', 'formal', 3),
    'windbreaker': TaxonomyRule('outer', 'windbreaker', 'windbreaker', 'spring', 'sporty', 2),
    'dress': TaxonomyRule('dress', 'dress', 'dress', 'summer', 'feminine', 2),
    'one-piece dress': TaxonomyRule('dress', 'onepiece', 'one-piece dress', 'spring', 'feminine', 2),
    'sneakers': TaxonomyRule('shoes', 'sneakers', 'sneakers', 'all', 'casual', 2),
    'boots': TaxonomyRule('shoes', 'boots', 'boots', 'winter', 'casual', 4),
    'loafers': TaxonomyRule('shoes', 'loafers', 'loafers', 'all', 'formal', 2),
    'heels': TaxonomyRule('shoes', 'heels', 'heels', 'spring', 'formal', 2),
    'sandals': TaxonomyRule('shoes', 'sandals', 'sandals', 'summer', 'casual', 1),
    'hat': TaxonomyRule('accessory', 'hat', 'hat', 'all', 'casual', 1),
    'cap': TaxonomyRule('accessory', 'cap', 'cap', 'all', 'sporty', 1),
    'bag': TaxonomyRule('accessory', 'bag', 'bag', 'all', 'casual', 1),
    'belt': TaxonomyRule('accessory', 'belt', 'belt', 'all', 'formal', 1),
    'scarf': TaxonomyRule('accessory', 'scarf', 'scarf', 'winter', 'formal', 2),
}


KEYWORD_HINTS: dict[str, str] = {
    'hood': 'hoodie', 'hoodie': 'hoodie', 'jacket': 'jacket', 'coat': 'coat', 'padding': 'padding jacket',
    'puffer': 'padding jacket', 'blazer': 'blazer', 'cardigan': 'cardigan', 'wind': 'windbreaker',
    'tee': 't-shirt', 'tshirt': 't-shirt', 't-shirt': 't-shirt', 'shirt': 'shirt', 'blouse': 'blouse', 'knit': 'knit top', 'sweat': 'sweatshirt',
    'tank': 'tank top', 'polo': 'polo shirt', 'jean': 'jeans', 'slacks': 'slacks', 'shorts': 'shorts', 'skirt': 'skirt',
    'legging': 'leggings', 'jogger': 'jogger pants', 'dress': 'dress', 'sneaker': 'sneakers',
    'boot': 'boots', 'loafer': 'loafers', 'heel': 'heels', 'sandal': 'sandals', 'hat': 'hat',
    'cap': 'cap', 'bag': 'bag', 'belt': 'belt', 'scarf': 'scarf',
}


PART_DEFAULT_LABEL: dict[str, str] = {
    'top': 'shirt',
    'outer': 'jacket',
    'bottom': 'jeans',
    'dress': 'dress',
    'shoes': 'sneakers',
    'accessory': 'bag',
}


def infer_label_from_filename(name: str | None) -> str | None:
    if not name:
        return None
    lowered = name.lower()
    for keyword, label in KEYWORD_HINTS.items():
        if keyword in lowered:
            return label
    return None


def part_to_fallback_label(part: str | None) -> str | None:
    if not part:
        return None
    return PART_DEFAULT_LABEL.get(part)


def taxonomy_from_label(label: str | None) -> TaxonomyRule:
    if not label:
        return TaxonomyRule('unknown', 'unknown', 'unknown', 'all', 'casual', 3)
    return DEFAULT_RULES.get(label, TaxonomyRule('unknown', label, label, 'all', 'casual', 3))
