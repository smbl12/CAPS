#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import json
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable

import requests

IMAGE_EXTS = {'.jpg', '.jpeg', '.png', '.webp'}


@dataclass
class Record:
    source_image: str
    mode: str
    part: str
    predicted_label: str
    confidence: float
    crop_source: str
    copied_crop: str
    review_status: str = 'pending'


def iter_images(root: Path) -> Iterable[Path]:
    for path in sorted(root.rglob('*')):
        if path.is_file() and path.suffix.lower() in IMAGE_EXTS:
            yield path


def safe_name(text: str) -> str:
    keep = []
    for ch in text.strip().lower():
        if ch.isalnum():
            keep.append(ch)
        elif ch in {' ', '-', '_'}:
            keep.append('_')
    cleaned = ''.join(keep).strip('_')
    while '__' in cleaned:
        cleaned = cleaned.replace('__', '_')
    return cleaned or 'unknown'


def post_json(url: str, payload: dict, secret: str | None, timeout: int) -> dict:
    headers = {'Content-Type': 'application/json'}
    if secret:
        headers['X-AI-SECRET'] = secret
    response = requests.post(url, headers=headers, data=json.dumps(payload), timeout=timeout)
    response.raise_for_status()
    return response.json()


def choose_label(item: dict, use_subcategory: bool) -> str:
    if use_subcategory:
        label = item.get('subcategory') or item.get('detail_tag') or item.get('category') or 'unknown'
    else:
        label = item.get('category') or 'unknown'
    return safe_name(str(label))


def copy_crop(src: Path, dst_dir: Path, source_stem: str, part: str, index: int) -> Path:
    dst_dir.mkdir(parents=True, exist_ok=True)
    ext = src.suffix.lower() or '.png'
    dst = dst_dir / f'{safe_name(source_stem)}__{safe_name(part)}__{index}{ext}'
    counter = 1
    while dst.exists():
        dst = dst_dir / f'{safe_name(source_stem)}__{safe_name(part)}__{index}_{counter}{ext}'
        counter += 1
    shutil.copy2(src, dst)
    return dst


def process_person_image(
    image_path: Path,
    api_base: str,
    secret: str | None,
    out_dir: Path,
    timeout: int,
    use_subcategory: bool,
) -> list[Record]:
    url = api_base.rstrip('/') + '/parse-person-from-path'
    payload = {'local_path': str(image_path), 'filename_hint': image_path.name}
    data = post_json(url, payload, secret, timeout)
    records: list[Record] = []
    for idx, item in enumerate(data.get('items', [])):
        crop_path = item.get('crop_path')
        if not crop_path:
            continue
        crop_src = Path(crop_path)
        if not crop_src.exists():
            continue
        part = safe_name(item.get('part') or 'unknown')
        pred_label = choose_label(item, use_subcategory=use_subcategory)
        destination = out_dir / part / pred_label
        copied = copy_crop(crop_src, destination, image_path.stem, part, idx)
        records.append(
            Record(
                source_image=str(image_path),
                mode='person',
                part=part,
                predicted_label=pred_label,
                confidence=float(item.get('confidence') or 0.0),
                crop_source=str(crop_src),
                copied_crop=str(copied),
            )
        )
    return records


def process_cloth_image(
    image_path: Path,
    api_base: str,
    secret: str | None,
    out_dir: Path,
    timeout: int,
    use_subcategory: bool,
) -> list[Record]:
    url = api_base.rstrip('/') + '/analyze-cloth-from-path'
    payload = {'local_path': str(image_path), 'filename_hint': image_path.name}
    data = post_json(url, payload, secret, timeout)
    part = safe_name(data.get('category') or 'unknown')
    pred_label = choose_label(data, use_subcategory=use_subcategory)
    destination = out_dir / part / pred_label
    copied = copy_crop(image_path, destination, image_path.stem, part, 0)
    return [
        Record(
            source_image=str(image_path),
            mode='cloth',
            part=part,
            predicted_label=pred_label,
            confidence=float(data.get('confidence') or 0.0),
            crop_source=str(image_path),
            copied_crop=str(copied),
        )
    ]


def write_manifest(records: list[Record], out_csv: Path) -> None:
    out_csv.parent.mkdir(parents=True, exist_ok=True)
    with out_csv.open('w', newline='', encoding='utf-8-sig') as f:
        writer = csv.DictWriter(
            f,
            fieldnames=[
                'source_image',
                'mode',
                'part',
                'predicted_label',
                'confidence',
                'crop_source',
                'copied_crop',
                'review_status',
            ],
        )
        writer.writeheader()
        for r in records:
            writer.writerow(r.__dict__)


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description='Call the AI server, copy crops into a pseudo-labeled dataset, and write a review manifest.')
    p.add_argument('--input-dir', required=True, help='Folder containing source images.')
    p.add_argument('--output-dir', required=True, help='Folder where copied crops will be stored.')
    p.add_argument('--api-base', default='http://127.0.0.1:9000', help='AI server base URL.')
    p.add_argument('--secret', default='change-me', help='X-AI-SECRET value. Use empty string to omit.')
    p.add_argument('--mode', choices=['person', 'cloth', 'auto'], default='person', help='person: use /parse-person-from-path, cloth: use /analyze-cloth-from-path, auto: choose by filename hints.')
    p.add_argument('--manifest', default='', help='CSV path to write review manifest. Defaults to <output-dir>/manifest.csv')
    p.add_argument('--timeout', type=int, default=180)
    p.add_argument('--use-category-only', action='store_true', help='Store crops under category names instead of subcategory/detail labels.')
    return p.parse_args()


def auto_mode(path: Path) -> str:
    lowered = path.name.lower()
    cloth_tokens = ('flatlay', 'product', 'cloth', 'item', 'detail', 'single')
    if any(token in lowered for token in cloth_tokens):
        return 'cloth'
    return 'person'


def main() -> int:
    args = parse_args()
    input_dir = Path(args.input_dir).expanduser().resolve()
    output_dir = Path(args.output_dir).expanduser().resolve()
    manifest_path = Path(args.manifest).expanduser().resolve() if args.manifest else (output_dir / 'manifest.csv')
    secret = args.secret or None

    if not input_dir.exists():
        raise SystemExit(f'Input directory not found: {input_dir}')

    records: list[Record] = []
    failures: list[tuple[str, str]] = []
    images = list(iter_images(input_dir))
    if not images:
        raise SystemExit(f'No images found under {input_dir}')

    for image_path in images:
        mode = args.mode if args.mode != 'auto' else auto_mode(image_path)
        try:
            if mode == 'person':
                new_records = process_person_image(
                    image_path=image_path,
                    api_base=args.api_base,
                    secret=secret,
                    out_dir=output_dir,
                    timeout=args.timeout,
                    use_subcategory=not args.use_category_only,
                )
            else:
                new_records = process_cloth_image(
                    image_path=image_path,
                    api_base=args.api_base,
                    secret=secret,
                    out_dir=output_dir,
                    timeout=args.timeout,
                    use_subcategory=not args.use_category_only,
                )
            records.extend(new_records)
            print(f'[OK] {image_path.name}: +{len(new_records)} item(s)')
        except Exception as exc:  # noqa: BLE001
            failures.append((str(image_path), str(exc)))
            print(f'[FAIL] {image_path.name}: {exc}')

    write_manifest(records, manifest_path)
    if failures:
        failure_csv = manifest_path.with_name(manifest_path.stem + '_failures.csv')
        with failure_csv.open('w', newline='', encoding='utf-8-sig') as f:
            writer = csv.writer(f)
            writer.writerow(['source_image', 'error'])
            writer.writerows(failures)
        print(f'Failures written to: {failure_csv}')

    print(f'Total records: {len(records)}')
    print(f'Manifest: {manifest_path}')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
