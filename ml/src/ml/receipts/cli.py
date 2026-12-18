"""The `ml` command: every step from new photos to a scored model. See ml/README.md."""

from __future__ import annotations

import argparse
from collections import Counter
from pathlib import Path

from . import dataset, evaluate, labels, photos
from .workspace import SPLITS, Workspace


def status(ws: Workspace) -> None:
    rows = ws.read_manifest()
    kept = [r for r in rows if r["status"] == "keep"]
    labeled = [r for r in kept if ws.label(r["rid"]) is not None]
    with_ocr = [r for r in kept if ws.ocr(r["rid"]) is not None]
    print(f"Data folder: {ws.root}")
    print(f"Photos: {len(rows)} ({dict(Counter(r['status'] for r in rows))})")
    print(f"Batches: {dict(Counter(r['batch'] for r in rows))}")
    print(f"Usable: {len(kept)}, labeled: {len(labeled)}, with app OCR: {len(with_ocr)}")
    for split in (*SPLITS, ""):
        part = [r for r in kept if r["split"] == split]
        ready = sum(1 for r in part if r in labeled and r in with_ocr)
        print(f"  {split or 'no split yet':<13} {len(part):>4} receipts, {ready:>4} ready to train")
    datasets = sorted(p.name for p in (ws.root / "datasets").glob("*") if p.is_dir())
    print(f"Datasets: {', '.join(datasets) or 'none'}")

    # The next thing to do.
    if len(labeled) < len(kept):
        print("Next: label the rest (ml tasks, Label Studio, ml import-labels).")
    elif any(not r["split"] for r in kept):
        print("Next: ml split")
    elif len(with_ocr) < len(kept):
        print("Next: read the photos with the app's OCR export, then ml import-ocr.")
    else:
        print("Next: ml build, then train in Colab.")


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="ml", description=__doc__)
    parser.add_argument("--data", help="data folder (default: $RECEIPTS_DATA or this folder)")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("status", help="what is in the data folder and what to do next")

    p = sub.add_parser("add-batch", help="register new photos from a folder")
    p.add_argument("folder", type=Path)
    p.add_argument("--batch", help="batch name (default: b<today>)")

    p = sub.add_parser("tasks", help="write files/tasks.json for Label Studio")
    p.add_argument("--rids", help="only these receipts, comma separated")
    p.add_argument("--splits", help="only these splits, e.g. val,test (new = not split yet)")
    p.add_argument("--all", action="store_true", help="also receipts that have a label")
    p.add_argument("--max-side", type=int, default=2000)

    p = sub.add_parser("ocr-photos", help="copy usable photos into one folder for the app's OCR")
    p.add_argument("folder", type=Path)
    p.add_argument("--splits", help="only these splits, e.g. val,test")

    p = sub.add_parser("import-labels", help="read a Label Studio JSON export")
    p.add_argument("export", type=Path)

    sub.add_parser("split", help="give labeled receipts without a split one")

    p = sub.add_parser("import-ocr", help="read the app's ocr-export.jsonl")
    p.add_argument("export", type=Path)

    p = sub.add_parser("build", help="make a training dataset")
    p.add_argument("name", nargs="?", help="dataset name (default: v<date-time>)")

    p = sub.add_parser("baseline", help="score the app's rules parser")
    p.add_argument("dataset")
    p.add_argument("--split", default="test", choices=SPLITS)

    p = sub.add_parser("score", help="score a model's predictions.jsonl")
    p.add_argument("dataset")
    p.add_argument("predictions", type=Path)
    p.add_argument("--model", required=True, help="a name for the model, e.g. qwen-0.6b-v1")
    p.add_argument("--split", default="test", choices=SPLITS)
    p.add_argument("--notes", default="")

    sub.add_parser("models", help="compare every scored model")

    args = parser.parse_args(argv)
    ws = Workspace.find(args.data)
    match args.command:
        case "status":
            status(ws)
        case "add-batch":
            photos.add_batch(ws, args.folder, args.batch)
        case "tasks":
            rids = {r.strip() for r in args.rids.split(",")} if args.rids else None
            splits = {s.strip() for s in args.splits.split(",")} if args.splits else None
            photos.make_tasks(ws, rids, splits, args.all, args.max_side)
        case "ocr-photos":
            splits = {s.strip() for s in args.splits.split(",")} if args.splits else None
            photos.photos_for_ocr(ws, args.folder, splits)
        case "import-labels":
            labels.import_labels(ws, args.export)
        case "split":
            labels.split(ws)
        case "import-ocr":
            dataset.import_ocr(ws, args.export)
        case "build":
            dataset.build(ws, args.name)
        case "baseline":
            evaluate.baseline(ws, args.dataset, args.split)
        case "score":
            evaluate.score_file(
                ws, args.dataset, args.split, args.model, args.predictions, args.notes
            )
        case "models":
            evaluate.show_models(ws)
