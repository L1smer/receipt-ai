"""Scores: how close a model's answers are to the checked labels.

The same code scores the rules parser (`ml baseline`) and every fine-tuned model (`ml score`,
and the Colab notebook), so their numbers can be compared. Each score is a share from 0 to 1.
"""

from __future__ import annotations

import csv
import re
from datetime import datetime
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any

from .prompt import answer_text, from_rules, parse_answer
from .workspace import Workspace, read_jsonl, write_json, write_jsonl

METRICS = (
    "valid_json",
    "store",
    "date",
    "total",
    "currency",
    "items_f1",
    "products",
    "adds_up",
    "all_main",
)


def _same_text(a: Any, b: Any, cutoff: float) -> bool:
    if not a or not b:
        return not a and not b
    fa, fb = (re.sub(r"[\W_]+", "", str(x).casefold()) for x in (a, b))
    return fa == fb or SequenceMatcher(None, fa, fb).ratio() >= cutoff


def _same_money(a: Any, b: Any) -> bool:
    if a is None or b is None:
        return a is None and b is None
    try:
        return abs(float(a) - float(b)) <= 0.011
    except (TypeError, ValueError):
        return False


def _items(answer: dict[str, Any]) -> list[dict[str, Any]]:
    items = answer.get("items")
    return [i for i in items if isinstance(i, dict)] if isinstance(items, list) else []


def score_one(answer: dict[str, Any] | None, gold: dict[str, Any]) -> dict[str, Any]:
    """Scores of one receipt. `gold` and `answer` are in the prompt.target() format."""
    gold_items = _items(gold)
    if answer is None:
        return {
            "valid_json": 0,
            "items_tp": 0,
            "items_pred": 0,
            "items_gold": len(gold_items),
            "products_right": 0,
            "products_gold": sum(1 for i in gold_items if i.get("product")),
        }
    store = _same_text(answer.get("store"), gold.get("store"), 0.8)
    date = answer.get("date") == gold.get("date")
    total = _same_money(answer.get("total"), gold.get("total"))
    currency = answer.get("currency") == gold.get("currency")

    # An item counts as found when its total matches and its name is close enough.
    predicted = _items(answer)
    used: set[int] = set()
    found = products_right = 0
    for item in gold_items:
        for i, guess in enumerate(predicted):
            if (
                i not in used
                and _same_money(guess.get("total"), item.get("total"))
                and _same_text(guess.get("name"), item.get("name"), 0.6)
            ):
                used.add(i)
                found += 1
                products_right += int(_same_product(guess.get("product"), item.get("product")))
                break

    adds_up = 0
    try:
        items_sum = sum(float(i.get("total") or 0) for i in predicted)
        adds_up = int(
            answer.get("total") is not None
            and abs(items_sum + float(answer.get("deposit") or 0) - float(answer["total"])) <= 0.05
        )
    except (TypeError, ValueError):
        pass
    return {
        "valid_json": 1,
        "store": int(store),
        "date": int(date),
        "total": int(total),
        "currency": int(currency),
        "adds_up": adds_up,
        "all_main": int(store and date and total),
        "items_tp": found,
        "items_pred": len(predicted),
        "items_gold": len(gold_items),
        "products_right": products_right,
        "products_gold": sum(1 for i in gold_items if i.get("product")),
    }


def _same_product(a: Any, b: Any) -> bool:
    return (
        bool(a)
        and bool(b)
        and " ".join(str(a).casefold().split()) == " ".join(str(b).casefold().split())
    )


def summarize(per_receipt: list[dict[str, Any]]) -> dict[str, float]:
    n = max(1, len(per_receipt))
    summary = {
        m: round(sum(r.get(m, 0) for r in per_receipt) / n, 3) for m in METRICS if m != "items_f1"
    }
    tp = sum(r["items_tp"] for r in per_receipt)
    precision = tp / max(1, sum(r["items_pred"] for r in per_receipt))
    recall = tp / max(1, sum(r["items_gold"] for r in per_receipt))
    summary["items_f1"] = round(2 * precision * recall / max(1e-9, precision + recall), 3)
    # Of the items that have a product in the label: found, and with the same product.
    right = sum(r.get("products_right", 0) for r in per_receipt)
    summary["products"] = round(
        right / max(1, sum(r.get("products_gold", 0) for r in per_receipt)), 3
    )
    summary["n"] = len(per_receipt)
    return summary


def score_predictions(
    dataset: Path, split: str, predictions: list[dict[str, Any]]
) -> tuple[dict[str, float], list[dict[str, Any]]]:
    """`predictions`: [{"id": "r0001", "output": "<the model's text>"}]."""
    gold = {e["id"]: e for e in read_jsonl(dataset / f"{split}.jsonl")}
    outputs = {p["id"]: p["output"] for p in predictions}
    rows = []
    for rid, example in gold.items():
        target = parse_answer(example["messages"][-1]["content"]) or {}
        answer = parse_answer(outputs.get(rid, ""))
        rows.append({"id": rid, **score_one(answer, target)})
    return summarize(rows), rows


def record(
    ws: Workspace,
    model: str,
    dataset: str,
    split: str,
    summary: dict[str, float],
    rows: list[dict[str, Any]],
    notes: str,
) -> None:
    run = ws.root / "runs" / model
    write_json(run / f"scores-{dataset}-{split}.json", {"summary": summary, "receipts": rows})
    registry = ws.root / "models.csv"
    fields = ["model", "dataset", "split", *METRICS, "n", "scored", "notes"]
    new = not registry.exists()
    with open(registry, "a", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fields)
        if new:
            writer.writeheader()
        writer.writerow(
            {
                "model": model,
                "dataset": dataset,
                "split": split,
                **summary,
                "scored": datetime.now().isoformat(timespec="minutes"),
                "notes": notes,
            }
        )
    print_summary(model, summary)
    print(f"Saved to {run} and added to {registry}.")


def print_summary(model: str, summary: dict[str, float]) -> None:
    print(f"{model} on {int(summary['n'])} receipts:")
    for metric in METRICS:
        print(f"  {metric:<10} {summary[metric]:.1%}")


def baseline(ws: Workspace, dataset: str, split: str) -> None:
    """Scores the app's rules parser, from what the app exported with the OCR."""
    folder = ws.root / "datasets" / dataset
    predictions = []
    for example in read_jsonl(folder / f"{split}.jsonl"):
        ocr = ws.ocr(example["id"]) or {}
        rules = (ocr.get("rules") or {}).get("receipt")
        answer = from_rules(rules) if rules else None
        predictions.append(
            {"id": example["id"], "output": "" if answer is None else answer_text(answer)}
        )
    model = "rules-v1"
    write_jsonl(ws.root / "runs" / model / f"predictions-{dataset}-{split}.jsonl", predictions)
    summary, rows = score_predictions(folder, split, predictions)
    record(ws, model, dataset, split, summary, rows, "app rules parser")


def score_file(ws: Workspace, dataset: str, split: str, model: str, path: Path, notes: str) -> None:
    folder = ws.root / "datasets" / dataset
    summary, rows = score_predictions(folder, split, read_jsonl(path))
    record(ws, model, dataset, split, summary, rows, notes)


def show_models(ws: Workspace) -> None:
    registry = ws.root / "models.csv"
    if not registry.exists():
        print("No model scored yet. Start with: ml baseline <dataset>")
        return
    with open(registry, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
    header = [
        "model",
        "dataset",
        "split",
        "n",
        "all_main",
        "store",
        "date",
        "total",
        "items_f1",
        "products",
    ]
    print("  ".join(f"{h:<14}" for h in header))
    for row in rows:
        print("  ".join(f"{row.get(h, ''):<14}" for h in header))
