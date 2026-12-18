from ml.receipts.evaluate import score_one, summarize
from ml.receipts.labels import bucket, number, parse_items
from ml.receipts.prompt import from_rules, parse_answer, target

LABEL = {
    "merchant": "Таврія В",
    "date": "2026-12-09",
    "time": "20:19",
    "currency": "UAH",
    "items": [
        {
            "name": "Банан Кавендіш вага",
            "qty": 0.348,
            "unit_price": 82.9,
            "total": 28.81,
            "discount": 0.04,
        },
        {"name": "Пакет", "qty": 2, "unit_price": 1.5, "total": 3.0},
    ],
    "total": 31.81,
    "deposit": None,
}


def test_numbers_in_any_format():
    assert number("1 234,56") == 1234.56
    assert number("1,234.56") == 1234.56
    assert number("12,50") == 12.5
    assert number("") is None


def test_item_lines():
    problems: list[str] = []
    items = parse_items("Томати | 1 | 77,50 | 64.29 | 13.21\nbad line", "r1", problems)
    assert items[0] == {
        "name": "Томати",
        "qty": 1.0,
        "unit_price": 77.5,
        "total": 64.29,
        "discount": 13.21,
    }
    assert len(problems) == 1


def test_a_split_never_changes():
    assert bucket("żabka") == bucket("żabka")
    assert {bucket(f"store{i}") for i in range(50)} == {"train", "val", "test"}


def test_a_perfect_answer_scores_full():
    gold = target(LABEL)
    scores = summarize([score_one(gold, gold)])
    assert scores["all_main"] == 1 and scores["items_f1"] == 1 and scores["adds_up"] == 1


def test_a_broken_answer_scores_zero():
    assert parse_answer("Sorry, I can't") is None
    scores = summarize([score_one(None, target(LABEL))])
    assert scores["valid_json"] == 0 and scores["items_f1"] == 0


def test_rules_parser_output_is_comparable():
    answer = from_rules(
        {
            "storeName": "ТАВРІЯ В",
            "purchasedAt": "2026-12-09T20:19",
            "currencyCode": "UAH",
            "totalMinor": 3181,
            "items": [
                {
                    "rawName": "Банан Кавендіш вага",
                    "quantityMilli": 348,
                    "unitPriceMinor": 8290,
                    "discountMinor": 4,
                    "totalMinor": 2881,
                }
            ],
        }
    )
    scores = score_one(answer, target(LABEL))
    assert scores["store"] == 1 and scores["total"] == 1 and scores["items_tp"] == 1


def test_product_is_the_sixth_column():
    problems: list[str] = []
    items = parse_items("Кава Американо L | 1 | 73.99 | 73.99 | 0 | Americano ", "r1", problems)
    assert items[0]["product"] == "americano" and "discount" not in items[0]


def test_prefill_always_writes_six_columns_and_reuses_products():
    from ml.receipts.labels import learn_products, suggest_product
    from ml.receipts.photos import to_prediction

    products: dict[tuple[str, str], str] = {}
    learn_products(
        products, {"items": [{"name": "BARCAFFE CAPPUCCINO", "product": "cappuccino"}]}, "Caffe bar"
    )
    assert suggest_product(products, "barcaffe  cappuccino", "Another bar") == "cappuccino"
    result = to_prediction({"items": [{"name": "X", "qty": 1, "unit_price": 2, "total": 2}]})
    items = next(r for r in result if r["from_name"] == "items")
    assert items["value"]["text"] == ["X | 1 | 2 | 2 | 0 | "]


def test_products_are_scored():
    gold = target(LABEL | {"items": [dict(LABEL["items"][0], product="banana")]})
    wrong = dict(gold, items=[dict(gold["items"][0], product="fruit")])
    assert summarize([score_one(gold, gold)])["products"] == 1
    assert summarize([score_one(wrong, gold)])["products"] == 0
