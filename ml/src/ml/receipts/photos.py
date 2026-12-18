"""`ml add-batch` registers new photos; `ml tasks` prepares them for Label Studio."""

from __future__ import annotations

import hashlib
import shutil
from datetime import date
from pathlib import Path
from typing import Any

import pillow_heif
from PIL import Image, ImageOps

from .labels import read_products, suggest_product
from .workspace import Row, Workspace, next_rid, write_json

pillow_heif.register_heif_opener()

PHOTO_SUFFIXES = {".jpg", ".jpeg", ".png", ".heic", ".heif", ".webp"}


def sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            digest.update(chunk)
    return digest.hexdigest()


def taken_on(path: Path) -> str:
    """The day the photo was taken, from its EXIF, as YYYY-MM-DD, or "" if unknown."""
    try:
        with Image.open(path) as image:
            exif = image.getexif()
            value = exif.get_ifd(0x8769).get(36867) or exif.get(306)  # DateTimeOriginal, DateTime
    except Exception:
        return ""
    if not isinstance(value, str) or len(value) < 10:
        return ""
    return value[:10].replace(":", "-")


def add_batch(ws: Workspace, source: Path, batch: str | None) -> None:
    rows = ws.read_manifest()
    batch = batch or f"b{date.today():%Y%m%d}"
    index = ws.photo_index()

    # Fingerprints of the photos we already have. Older rows get theirs now, once.
    known: dict[str, Row] = {}
    for row in rows:
        if not row["sha256"] and (path := index.get(row["file"].lower())):
            row["sha256"] = sha256(path)
        if row["sha256"]:
            known.setdefault(row["sha256"], row)
    known_names = {row["file"].lower() for row in rows}

    new = sorted(p for p in source.rglob("*") if p.suffix.lower() in PHOTO_SUFFIXES)
    target = ws.photos / batch
    number = next_rid(rows)
    added = duplicates = 0
    for path in new:
        digest = sha256(path)
        rid = f"r{number:04d}"
        if digest in known:
            # Already registered (same bytes). A copy inside photos/ is simply the same photo.
            if path.resolve().is_relative_to(ws.photos.resolve()):
                continue
            original = known[digest]
            if original["file"].lower() == path.name.lower():
                continue
            status, dup_of = "duplicate", f"{original['rid']} {original['file']}"
            duplicates += 1
        else:
            status, dup_of = "keep", ""
        name = path.name if path.name.lower() not in known_names else f"{rid}_{path.name}"
        target.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, target / name)
        row = {column: "" for column in rows[0]} if rows else {}
        row.update(
            rid=rid,
            split="",
            status=status,
            dup_of=dup_of,
            file=name,
            photo_taken=taken_on(path),
            batch=batch,
            sha256=digest,
            notes="",
        )
        rows.append(row)
        known.setdefault(digest, row)
        known_names.add(name.lower())
        number += 1
        added += 1

    ws.write_manifest(rows)
    print(f"Batch {batch}: {added} new photos copied to {target}.")
    if duplicates:
        print(f"{duplicates} of them are exact copies of earlier photos and are marked duplicate.")
    print("Photos of the same receipt taken twice are not caught: skip them in Label Studio")
    print("(photo quality 'not a receipt') or set status=duplicate in manifest.csv.")
    print("Next: ml tasks")


def make_tasks(
    ws: Workspace,
    rids: set[str] | None,
    splits: set[str] | None,
    include_labeled: bool,
    max_side: int,
) -> None:
    rows = [r for r in ws.read_manifest() if r["status"] == "keep"]
    if splits:
        rows = [r for r in rows if (r["split"] or "new") in splits]
    if rids:
        rows = [r for r in rows if r["rid"] in rids]
    elif not include_labeled:
        rows = [r for r in rows if ws.label(r["rid"]) is None]

    index = ws.photo_index()
    products = read_products(ws)
    out = ws.files / "receipts"
    out.mkdir(parents=True, exist_ok=True)
    tasks, missing = [], []
    for row in rows:
        source = index.get(row["file"].lower())
        if source is None:
            missing.append(row["file"])
            continue
        image_path = out / f"{row['rid']}.jpg"
        if not image_path.exists():
            with Image.open(source) as image:
                upright = ImageOps.exif_transpose(image).convert("RGB")
                upright.thumbnail((max_side, max_side))
                upright.save(image_path, quality=90)
        task: dict[str, Any] = {
            "data": {
                "image": f"/data/local-files/?d=receipts/{row['rid']}.jpg",
                "rid": row["rid"],
                "split": row["split"] or "new",
                "country": row["country"] or "?",
                "file": row["file"],
                "hint": row["notes"] or " ",
            }
        }
        # Start from the checked label when relabeling, else from a pre-filled guess.
        start = ws.label(row["rid"]) or ws.prelabel(row["rid"])
        if start:
            for item in start.get("items") or []:
                if not item.get("product"):
                    store = row["store"] or start.get("merchant") or ""
                    item["product"] = suggest_product(products, item.get("name") or "", store)
            task["predictions"] = [{"model_version": "prefill", "result": to_prediction(start)}]
        tasks.append(task)

    write_json(ws.files / "tasks.json", tasks)
    print(f"{len(tasks)} tasks written to {ws.files / 'tasks.json'}")
    print(f"{sum('predictions' in t for t in tasks)} of them have pre-filled answers.")
    if missing:
        print(f"Not found under photos/: {len(missing)}, e.g. {', '.join(missing[:5])}")
    print("Next: import tasks.json into Label Studio, label, export JSON, then ml import-labels.")


def photos_for_ocr(ws: Workspace, target: Path, splits: set[str] | None) -> None:
    """Copies the usable original photos into one flat folder for the app's OCR export.

    Names stay as they are (`ml import-ocr` matches by name); photos already there are skipped,
    so the same folder can be topped up after every new batch.
    """
    rows = [r for r in ws.read_manifest() if r["status"] == "keep"]
    if splits:
        rows = [r for r in rows if (r["split"] or "new") in splits]
    index = ws.photo_index()
    target.mkdir(parents=True, exist_ok=True)
    copied = skipped = 0
    missing = []
    for row in rows:
        source = index.get(row["file"].lower())
        if source is None:
            missing.append(row["file"])
            continue
        destination = target / source.name
        if destination.exists():
            skipped += 1
            continue
        shutil.copy2(source, destination)
        copied += 1
    size = sum(p.stat().st_size for p in target.iterdir() if p.is_file()) / 1e6
    print(
        f"{copied} photos copied to {target} ({skipped} were there already, {size:.0f} MB in all)."
    )
    if missing:
        print(f"Not found under photos/: {len(missing)}, e.g. {', '.join(missing[:5])}")
    print("Next: put this folder where the phone can open it, then the app's dev menu ->")
    print("Export OCR for training. Afterwards: ml import-ocr <folder>/ocr-export.jsonl")


def to_prediction(label: dict[str, Any]) -> list[dict[str, Any]]:
    """A label as a Label Studio pre-filled answer (see ml/label-studio/labeling_config.xml)."""
    result: list[dict[str, Any]] = []

    def text(name: str, value: Any) -> None:
        if value not in (None, "", []):
            result.append(
                {
                    "from_name": name,
                    "to_name": "image",
                    "type": "textarea",
                    "value": {"text": [str(value)]},
                }
            )

    def choice(name: str, value: Any) -> None:
        if value:
            result.append(
                {
                    "from_name": name,
                    "to_name": "image",
                    "type": "choices",
                    "value": {"choices": [value]},
                }
            )

    text("merchant", label.get("merchant"))
    text("date", label.get("date"))
    text("time", label.get("time"))
    choice("currency", label.get("currency"))
    lines = []
    for item in label.get("items") or []:
        # Always all six columns, so the product is always the last one.
        keys = ("name", "qty", "unit_price", "total", "discount", "product")
        columns = [item.get(k) for k in keys]
        columns[4] = columns[4] or 0
        lines.append(" | ".join("" if c is None else str(c) for c in columns))
    text("items", "\n".join(lines))
    for name in ("total", "tax", "deposit", "discount_total"):
        text(name, label.get(name))
    choice("payment_method", label.get("payment_method"))
    choice("category", label.get("category"))
    choice("photo_quality", label.get("photo_quality") or "ok")
    text("notes", label.get("notes") or label.get("_note"))
    return result
