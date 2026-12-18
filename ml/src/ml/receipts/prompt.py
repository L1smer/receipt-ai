"""What the model reads and what it must answer. The app has to build exactly the same prompt.

Input: the printed rows the app's OCR found (ocr-export.jsonl "rows"), one per line.
Answer: one JSON object, keys always in this order:

    {"store": "Таврія В", "date": "2026-12-09", "time": "20:19", "currency": "UAH",
     "total": 469.0, "deposit": null,
     "items": [{"name": "Огірки вага (Україна) колючий", "product": "cucumber", "qty": 0.352,
                "unit_price": 279.9, "discount": 0.13, "total": 98.39}]}

"name" is the item as printed. "product" is what it is, in plain English and lower case, the way a
person would name it in a "what do I buy most" report: "cappuccino", "milk", "banana". No brand,
size or percent, so the same thing from different shops and countries gets the same product.

Money is in the receipt's currency with a dot ("12.50"), item total is after its discount,
items + deposit = total. Unknown values are null.
"""

from __future__ import annotations

import json
from typing import Any

PROMPT_VERSION = 2

SYSTEM = (
    "You read shop receipts. The user gives the text that OCR found on a receipt photo, one "
    "printed row per line; OCR makes mistakes. Answer with one JSON object and nothing else: "
    '{"store": string|null, "date": "YYYY-MM-DD"|null, "time": "HH:MM"|null, '
    '"currency": "UAH"|"PLN"|"EUR"|"CZK"|"TRY"|other ISO code|null, "total": number|null, '
    '"deposit": number|null, "items": [{"name": string, "product": string, "qty": number, '
    '"unit_price": number|null, "discount": number, "total": number}]}. '
    "total is the amount paid. An item's total is after its discount. Cancelled lines are left "
    "out. Bottle deposits go in deposit, not in items. name is the item as printed; product is "
    "what it is in plain lower-case English without brand, size or percent, the way a person "
    'would say it ("cappuccino", "milk", "banana"). Use null for what you cannot read.'
)


def user_text(rows: list[dict[str, Any]]) -> str:
    return "\n".join(str(row["text"]) for row in rows if str(row.get("text", "")).strip())


def target(label: dict[str, Any]) -> dict[str, Any]:
    """A checked label (labels/rNNNN.json) as the answer the model must give."""
    return {
        "store": label.get("merchant"),
        "date": label.get("date"),
        "time": label.get("time"),
        "currency": label.get("currency") if label.get("currency") != "other" else None,
        "total": label.get("total"),
        "deposit": label.get("deposit"),
        "items": [
            {
                "name": item.get("name") or "",
                "product": item.get("product"),
                "qty": item.get("qty") if item.get("qty") is not None else 1,
                "unit_price": item.get("unit_price"),
                "discount": item.get("discount") or 0,
                "total": item.get("total"),
            }
            for item in label.get("items") or []
        ],
    }


def answer_text(answer: dict[str, Any]) -> str:
    return json.dumps(answer, ensure_ascii=False, separators=(",", ":"))


def messages(rows: list[dict[str, Any]], label: dict[str, Any] | None) -> list[dict[str, str]]:
    chat = [
        {"role": "system", "content": SYSTEM},
        {"role": "user", "content": user_text(rows)},
    ]
    if label is not None:
        chat.append({"role": "assistant", "content": answer_text(target(label))})
    return chat


def parse_answer(text: str) -> dict[str, Any] | None:
    """The JSON object in a model's answer, or None if there is none."""
    start, end = text.find("{"), text.rfind("}")
    if start == -1 or end <= start:
        return None
    try:
        value = json.loads(text[start : end + 1])
    except json.JSONDecodeError:
        return None
    return value if isinstance(value, dict) else None


def from_rules(receipt: dict[str, Any]) -> dict[str, Any]:
    """The app's rules parser result (ParsedReceipt, minor units) in the answer format."""

    def money(minor: Any) -> float | None:
        return None if minor is None else round(minor / 100, 2)

    purchased = receipt.get("purchasedAt") or ""
    time = purchased[11:16] if len(purchased) >= 16 else None
    return {
        "store": receipt.get("storeName"),
        "date": purchased[:10] or None,
        "time": None if time == "00:00" else time,
        "currency": receipt.get("currencyCode"),
        "total": money(receipt.get("totalMinor")),
        "deposit": None,
        "items": [
            {
                "name": item.get("rawName") or item.get("name") or "",
                "product": None,
                "qty": (item.get("quantityMilli") or 1000) / 1000,
                "unit_price": money(item.get("unitPriceMinor")),
                "discount": money(item.get("discountMinor")) or 0,
                "total": money(item.get("totalMinor")),
            }
            for item in receipt.get("items") or []
        ],
    }
