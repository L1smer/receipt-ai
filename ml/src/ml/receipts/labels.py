"""`ml import-labels` reads a Label Studio export; `ml split` gives new receipts a split."""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from typing import Any

from .workspace import SPLITS, Row, Workspace, store_key, write_json

LABEL_FIELDS_MONEY = ("total", "tax", "deposit", "discount_total")


def number(text: Any) -> float | None:
    """ "1 234,56", "1,234.56", "12,50" -> float. None when empty or unreadable."""
    if text is None:
        return None
    s = str(text).strip().replace(" ", "").replace(" ", "")
    if not s:
        return None
    if "," in s and "." in s:
        comma_last = s.rfind(",") > s.rfind(".")
        s = s.replace(".", "").replace(",", ".") if comma_last else s.replace(",", "")
    else:
        s = s.replace(",", ".")
    try:
        return round(float(re.sub(r"[^0-9.\-]", "", s)), 3)
    except ValueError:
        return None


def parse_items(text: str | None, rid: str, problems: list[str]) -> list[dict[str, Any]]:
    """One item per line: name | qty | unit_price | total [| discount]."""
    items = []
    for n, line in enumerate((text or "").splitlines(), 1):
        if not line.strip():
            continue
        columns = [c.strip() for c in line.split("|")]
        if len(columns) < 4:
            problems.append(f"{rid}: item line {n} needs 4 columns: {line!r}")
            columns += [""] * (4 - len(columns))
        item: dict[str, Any] = {
            "name": columns[0],
            "qty": number(columns[1]),
            "unit_price": number(columns[2]),
            "total": number(columns[3]),
        }
        if len(columns) > 4 and number(columns[4]):
            item["discount"] = number(columns[4])
        items.append(item)
    return items


def check(rid: str, label: dict[str, Any]) -> list[str]:
    problems = []
    if label["date"] and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", label["date"]):
        problems.append(f"{rid}: date should be YYYY-MM-DD, got {label['date']!r}")
    if label["time"] and not re.fullmatch(r"\d{2}:\d{2}", label["time"]):
        problems.append(f"{rid}: time should be HH:MM, got {label['time']!r}")
    if label["total"] is None:
        problems.append(f"{rid}: no total")
    elif label["items"]:
        items = sum(i["total"] or 0 for i in label["items"]) + (label["deposit"] or 0)
        if abs(items - label["total"]) > 0.05:
            problems.append(
                f"{rid}: items + deposit = {items:.2f} but total = {label['total']:.2f}"
            )
    return problems


def from_annotation(rid: str, result: list[dict[str, Any]], problems: list[str]) -> dict[str, Any]:
    values: dict[str, str] = {}
    for region in result:
        value = region.get("value", {})
        if "text" in value:
            values[region["from_name"]] = "\n".join(value["text"]).strip()
        elif "choices" in value:
            values[region["from_name"]] = value["choices"][0]
    label: dict[str, Any] = {
        "merchant": values.get("merchant") or None,
        "date": values.get("date") or None,
        "time": values.get("time") or None,
        "currency": values.get("currency"),
        "items": parse_items(values.get("items"), rid, problems),
        **{name: number(values.get(name)) for name in LABEL_FIELDS_MONEY},
        "payment_method": values.get("payment_method"),
        "category": values.get("category"),
        "photo_quality": values.get("photo_quality") or "ok",
        "notes": values.get("notes") or None,
    }
    problems.extend(check(rid, label))
    return label


def import_labels(ws: Workspace, export: Path) -> None:
    with open(export, encoding="utf-8") as f:
        tasks = json.load(f)
    rows = {r["rid"]: r for r in ws.read_manifest()}
    problems: list[str] = []
    saved = skipped = 0
    for task in tasks:
        annotations = [a for a in task.get("annotations", []) if not a.get("was_cancelled")]
        rid = task.get("data", {}).get("rid")
        if not annotations or rid not in rows:
            continue
        # The newest answer wins.
        latest = max(annotations, key=lambda a: a.get("updated_at") or a.get("created_at") or "")
        label = from_annotation(rid, latest["result"], problems)
        write_json(ws.root / "labels" / f"{rid}.json", label)
        row = rows[rid]
        if label["photo_quality"] == "not a receipt":
            row["status"] = "excluded"
            skipped += 1
        row["store"] = label["merchant"] or row["store"]
        row["currency"] = label["currency"] or row["currency"]
        row["date"] = label["date"] or row["date"]
        row["total"] = f"{label['total']:.2f}" if label["total"] is not None else row["total"]
        saved += 1
    ws.write_manifest(list(rows.values()))
    (ws.root / "labels").mkdir(exist_ok=True)
    (ws.root / "labels" / "problems.txt").write_text("\n".join(problems) + "\n", encoding="utf-8")
    print(f"{saved} labels saved to {ws.root / 'labels'} ({skipped} marked 'not a receipt').")
    print(f"{len(problems)} problems, see labels/problems.txt. Fix them in Label Studio and import")
    print("again; the newest answer replaces the old one.")
    print("Next: ml split")


def bucket(unit: str, train: int = 80, val: int = 10) -> str:
    """The same name always lands in the same split, so a split never changes once it is set."""
    n = int(hashlib.sha1(unit.encode("utf-8")).hexdigest(), 16) % 100
    return "train" if n < train else "val" if n < train + val else "test"


def split(ws: Workspace) -> None:
    """Gives labeled receipts without a split one. Receipts that have a split keep it.

    - A store already in exactly one split: the new receipt joins it, so val/test stay stores
      the model has never seen.
    - A big chain already in several splits: grouped by store and day, like the first split.
    - A new store: all its receipts go together, about 80/10/10.
    """
    rows = ws.read_manifest()
    splits_of: dict[str, set[str]] = {}
    for row in rows:
        if row["status"] == "keep" and row["split"] in SPLITS and row["store"]:
            splits_of.setdefault(store_key(row["store"]), set()).add(row["split"])

    assigned: dict[str, int] = {}
    waiting = 0
    for row in rows:
        if row["status"] != "keep" or row["split"]:
            continue
        if ws.label(row["rid"]) is None or not row["store"]:
            waiting += 1
            continue
        key = store_key(row["store"])
        known = splits_of.get(key, set())
        if len(known) == 1:
            row["split"] = next(iter(known))
        elif known:
            row["split"] = bucket(f"{key}|{row['date'] or row['photo_taken']}")
        else:
            row["split"] = bucket(key)
        assigned[row["split"]] = assigned.get(row["split"], 0) + 1
    _mark_seen_stores(rows)
    ws.write_manifest(rows)
    print(f"New splits: {assigned or 'none'}. {waiting} receipts wait for a label first.")
    print("Next: ml import-ocr (if not done yet), then ml build")


def _mark_seen_stores(rows: list[Row]) -> None:
    train = {store_key(r["store"]) for r in rows if r["split"] == "train" and r["status"] == "keep"}
    for row in rows:
        if row["status"] == "keep" and row["split"]:
            row["store_seen_in_train"] = "yes" if store_key(row["store"]) in train else "no"
