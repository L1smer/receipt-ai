"""`ml import-ocr` stores the app's OCR per receipt; `ml build` makes the training files."""

from __future__ import annotations

import re
from collections import Counter
from datetime import datetime
from pathlib import Path

from .prompt import PROMPT_VERSION, messages
from .workspace import SPLITS, Workspace, read_jsonl, write_json, write_jsonl


def import_ocr(ws: Workspace, export: Path) -> None:
    """Matches each photo of the app's ocr-export.jsonl to a receipt by its file name.

    The folder you read on the phone may hold the originals (IMG_4933.HEIC) or Label Studio's
    copies (r0042.jpg); both work. The extension may differ: the phone can turn HEIC into JPG.
    """
    rows = ws.read_manifest()
    by_stem: dict[str, str] = {}
    for row in sorted(rows, key=lambda r: r["status"] != "keep"):  # kept rows win
        by_stem.setdefault(Path(row["file"]).stem.lower(), row["rid"])
    rids = {row["rid"] for row in rows}

    matched, unknown = 0, []
    for record in read_jsonl(export):
        stem = Path(record["file"]).stem.lower()
        rid = stem if stem in rids else by_stem.get(stem)
        if rid is None and (m := re.match(r"(r\d{4,})", stem)) and m.group(1) in rids:
            rid = m.group(1)
        if rid is None:
            unknown.append(record["file"])
            continue
        write_json(ws.root / "ocr" / f"{rid}.json", record)
        matched += 1
    print(f"{matched} OCR results saved to {ws.root / 'ocr'}.")
    if unknown:
        print(f"{len(unknown)} photos match no receipt in manifest.csv: {', '.join(unknown[:5])}")
        print("Register them first with ml add-batch.")


def build(ws: Workspace, name: str | None) -> None:
    name = name or f"v{datetime.now():%Y%m%d-%H%M}"
    out = ws.root / "datasets" / name
    if out.exists():
        raise SystemExit(f"{out} exists already. Datasets never change: pick another name.")

    rows = [r for r in ws.read_manifest() if r["status"] == "keep" and r["split"] in SPLITS]
    examples: dict[str, list[dict[str, object]]] = {split: [] for split in SPLITS}
    missing: Counter[str] = Counter()
    for row in rows:
        label = ws.label(row["rid"])
        ocr = ws.ocr(row["rid"])
        if label is None:
            missing["label"] += 1
            continue
        if label.get("photo_quality") == "not a receipt":
            continue
        if ocr is None:
            missing["ocr"] += 1
            continue
        examples[row["split"]].append(
            {
                "id": row["rid"],
                "store": row["store"],
                "photo_quality": label.get("photo_quality"),
                "ocr_model": ocr.get("ocrModelId"),
                "messages": messages(ocr["rows"], label),
            }
        )

    counts = {split: write_jsonl(out / f"{split}.jsonl", examples[split]) for split in SPLITS}
    write_json(
        out / "card.json",
        {
            "name": name,
            "created": datetime.now().isoformat(timespec="seconds"),
            "prompt_version": PROMPT_VERSION,
            "counts": counts,
            "skipped": dict(missing),
            "ids": {split: [e["id"] for e in examples[split]] for split in SPLITS},
        },
    )
    print(f"Dataset {name}: {counts} -> {out}")
    if missing:
        print(f"Left out, because they have no {' / no '.join(missing)}: {dict(missing)}")
    print("Next: upload this folder to Google Drive and run the Colab notebook.")
