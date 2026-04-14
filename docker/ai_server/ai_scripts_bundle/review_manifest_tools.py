#!/usr/bin/env python3
from __future__ import annotations

import argparse
import csv
import shutil
from collections import Counter
from pathlib import Path


def load_rows(path: Path) -> list[dict[str, str]]:
    with path.open('r', newline='', encoding='utf-8-sig') as f:
        return list(csv.DictReader(f))


def save_rows(path: Path, rows: list[dict[str, str]]) -> None:
    if not rows:
        return
    with path.open('w', newline='', encoding='utf-8-sig') as f:
        writer = csv.DictWriter(f, fieldnames=list(rows[0].keys()))
        writer.writeheader()
        writer.writerows(rows)


def cmd_summary(manifest: Path) -> int:
    rows = load_rows(manifest)
    by_part = Counter(row['part'] for row in rows)
    by_label = Counter(row['predicted_label'] for row in rows)
    by_status = Counter(row.get('review_status', 'pending') for row in rows)
    print('By part:')
    for key, value in by_part.most_common():
        print(f'  {key}: {value}')
    print('\nBy label:')
    for key, value in by_label.most_common(20):
        print(f'  {key}: {value}')
    print('\nBy review status:')
    for key, value in by_status.most_common():
        print(f'  {key}: {value}')
    return 0


def cmd_relabel(manifest: Path, src_label: str, dst_label: str, apply_move: bool) -> int:
    rows = load_rows(manifest)
    changed = 0
    for row in rows:
        if row['predicted_label'] != src_label:
            continue
        old_path = Path(row['copied_crop'])
        row['predicted_label'] = dst_label
        row['review_status'] = 'approved' if row.get('review_status') != 'rejected' else row['review_status']
        if apply_move and old_path.exists():
            new_dir = old_path.parent.parent / dst_label
            new_dir.mkdir(parents=True, exist_ok=True)
            new_path = new_dir / old_path.name
            shutil.move(str(old_path), str(new_path))
            row['copied_crop'] = str(new_path)
        changed += 1
    save_rows(manifest, rows)
    print(f'Updated {changed} rows from {src_label} -> {dst_label}')
    return 0


def cmd_mark(manifest: Path, label: str, status_value: str) -> int:
    rows = load_rows(manifest)
    changed = 0
    for row in rows:
        if row['predicted_label'] == label:
            row['review_status'] = status_value
            changed += 1
    save_rows(manifest, rows)
    print(f'Marked {changed} rows with status={status_value} for label={label}')
    return 0


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description='Small manifest utility for pseudo-labeled crop datasets.')
    sub = p.add_subparsers(dest='cmd', required=True)

    s = sub.add_parser('summary')
    s.add_argument('--manifest', required=True)

    r = sub.add_parser('relabel')
    r.add_argument('--manifest', required=True)
    r.add_argument('--src-label', required=True)
    r.add_argument('--dst-label', required=True)
    r.add_argument('--move-files', action='store_true')

    m = sub.add_parser('mark')
    m.add_argument('--manifest', required=True)
    m.add_argument('--label', required=True)
    m.add_argument('--status', required=True, choices=['pending', 'approved', 'rejected'])

    return p.parse_args()


def main() -> int:
    args = parse_args()
    manifest = Path(args.manifest).expanduser().resolve()
    if args.cmd == 'summary':
        return cmd_summary(manifest)
    if args.cmd == 'relabel':
        return cmd_relabel(manifest, args.src_label, args.dst_label, args.move_files)
    return cmd_mark(manifest, args.label, args.status)


if __name__ == '__main__':
    raise SystemExit(main())
