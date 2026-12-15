"""The data folder on your PC and the manifest that lists every photo in it.

Photos and labels never go into this repository (it is public). They live in a data folder,
for example D:\\IT\\receipt-labeling, laid out like this:

    photos/              the original photos, as downloaded (any sub-folders)
    files/receipts/      rNNNN.jpg, the copies Label Studio shows (made by `ml tasks`)
    files/tasks.json     what to import into Label Studio
    manifest.csv         one row per photo: id, split, status, store ...
    prelabels/           optional pre-filled answers, rNNNN.json
    labels/              your checked labels, rNNNN.json (made by `ml import-labels`)
    ocr/                 the app's OCR of each photo, rNNNN.json (made by `ml import-ocr`)
    datasets/<name>/     training files (made by `ml build`)
    runs/<model>/        predictions and scores of a model
    models.csv           every model you scored, to compare them
"""

from __future__ import annotations

import csv
import json
import os
import re
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path
from typing import Any

SPLITS = ("train", "val", "test")

# The columns of manifest.csv, in order. Older manifests miss the last ones; they are added.
COLUMNS = [
    "rid",
    "split",
    "status",
    "country",
    "currency",
    "store",
    "store_folder",
    "date",
    "total",
    "store_seen_in_train",
    "dup_of",
    "file",
    "drive_id",
    "drive_link",
    "photo_taken",
    "notes",
    "batch",
    "sha256",
]

Row = dict[str, str]


@dataclass
class Workspace:
    root: Path

    @classmethod
    def find(cls, data: str | None) -> Workspace:
        root = Path(data or os.environ.get("RECEIPTS_DATA") or ".").resolve()
        if not (root / "manifest.csv").exists():
            raise SystemExit(
                f"No manifest.csv in {root}. Pass --data with your data folder, "
                "or set the RECEIPTS_DATA environment variable."
            )
        return cls(root)

    # Folders -------------------------------------------------------------------------------

    @property
    def manifest_path(self) -> Path:
        return self.root / "manifest.csv"

    @property
    def photos(self) -> Path:
        return self.root / "photos"

    @property
    def files(self) -> Path:
        return self.root / "files"

    def folder(self, name: str) -> Path:
        path = self.root / name
        path.mkdir(parents=True, exist_ok=True)
        return path

    # Manifest ------------------------------------------------------------------------------

    def read_manifest(self) -> list[Row]:
        with open(self.manifest_path, encoding="utf-8", newline="") as f:
            rows = list(csv.DictReader(f))
        for row in rows:
            for column in COLUMNS:
                row.setdefault(column, "")
            # The first batch was split before batches had names.
            row["batch"] = row["batch"] or "b001"
        return rows

    def write_manifest(self, rows: list[Row]) -> None:
        tmp = self.manifest_path.with_suffix(".csv.tmp")
        with open(tmp, "w", encoding="utf-8", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=COLUMNS, extrasaction="ignore")
            writer.writeheader()
            writer.writerows(rows)
        tmp.replace(self.manifest_path)

    # Per-receipt JSON ----------------------------------------------------------------------

    def label(self, rid: str) -> dict[str, Any] | None:
        return read_json(self.root / "labels" / f"{rid}.json")

    def ocr(self, rid: str) -> dict[str, Any] | None:
        return read_json(self.root / "ocr" / f"{rid}.json")

    def prelabel(self, rid: str) -> dict[str, Any] | None:
        return read_json(self.root / "prelabels" / f"{rid}.json")

    def photo_index(self) -> dict[str, Path]:
        """Every photo under photos/, by lower-case file name."""
        index: dict[str, Path] = {}
        if self.photos.exists():
            for path in sorted(self.photos.rglob("*")):
                if path.is_file():
                    index.setdefault(path.name.lower(), path)
        return index


def read_json(path: Path) -> dict[str, Any] | None:
    if not path.exists():
        return None
    with open(path, encoding="utf-8") as f:
        data: dict[str, Any] = json.load(f)
    return data


def write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write("\n")


def write_jsonl(path: Path, records: Iterable[Any]) -> int:
    path.parent.mkdir(parents=True, exist_ok=True)
    count = 0
    with open(path, "w", encoding="utf-8") as f:
        for record in records:
            f.write(json.dumps(record, ensure_ascii=False) + "\n")
            count += 1
    return count


def read_jsonl(path: Path) -> list[dict[str, Any]]:
    records = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            if line.strip():
                records.append(json.loads(line))
    return records


def next_rid(rows: list[Row]) -> int:
    numbers = [int(m.group(1)) for r in rows if (m := re.fullmatch(r"r(\d+)", r["rid"]))]
    return max(numbers, default=0) + 1


def store_key(name: str) -> str:
    """Store names compare without case, spaces or punctuation."""
    return re.sub(r"[\W_]+", "", name.casefold())
