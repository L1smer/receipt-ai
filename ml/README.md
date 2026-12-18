# ml: training the receipt parser

The app reads a receipt in two steps: OCR finds the text (ADR-004), then a parser turns the text
into a receipt. Today the parser is rules (`rules-v1`); ADR-005 replaces it with a small language
model fine-tuned on our own receipts. This folder holds everything needed to train and compare
those models, again and again as new receipts come in.

> **Privacy.** This repository is public. Photos, labels, OCR text and datasets never go in it.
> They live in a **data folder** on your PC (for example `D:\IT\receipt-labeling`) and in your
> Google Drive.

## One-time setup

1. Install [uv](https://docs.astral.sh/uv/).
2. Tell the tools where your data folder is, and (Windows with Smart App Control) which Python to
   use. In PowerShell, then open a new terminal:
   ```powershell
   [Environment]::SetEnvironmentVariable("RECEIPTS_DATA", "D:\IT\receipt-labeling", "User")
   [Environment]::SetEnvironmentVariable("UV_PYTHON", "C:\Python315\python.exe", "User")
   ```
3. In this folder: `uv sync`. From now on, run commands as `uv run ml <command>`.
   **Windows with Smart App Control:** it blocks the `ml.exe` launcher and anything uv has to
   compile. Set `UV_NO_DEV=1` (skips Jupyter and the lint tools) the same way as above, and run
   `uv run python -m ml <command>` instead of `uv run ml <command>`.
4. The data folder needs `manifest.csv` at its top and the photos under `photos\`.
   `uv run ml status` checks it.
5. Label Studio: see the setup guide that came with the dataset. Use
   [`label-studio/labeling_config.xml`](label-studio/labeling_config.xml) as the labeling config.

## The loop: new receipts → new model

| Step | Where | Command |
|---|---|---|
| 1. Register new photos | PC | `uv run ml add-batch <folder with new photos>` |
| 2. Prepare them for labeling | PC | `uv run ml tasks` → import `files\tasks.json` into Label Studio |
| 3. Label | Label Studio | check every field, **Submit** |
| 4. Bring the labels back | PC | Export → JSON, then `uv run ml import-labels <export.json>` |
| 5. Give them a split | PC | `uv run ml split` |
| 6. Read them with the app's OCR | phone | dev menu → **Export OCR for training** (below) |
| 7. Bring the OCR back | PC | `uv run ml import-ocr <ocr-export.jsonl>` |
| 8. Make a dataset | PC | `uv run ml build v2` |
| 9. Score the rules parser | PC | `uv run ml baseline v2` |
| 10. Train and score a model | Colab | [`notebooks/finetune_receipts.ipynb`](notebooks/finetune_receipts.ipynb) |
| 11. Compare | PC | `uv run ml score v2 <predictions.jsonl> --model <name>`, then `uv run ml models` |

`uv run ml status` tells you at any time how many receipts are labeled, split and read, and which
step comes next.

### Rules that keep the numbers honest

- **A split never changes.** Receipts that have one keep it. Only new receipts get one.
- **New receipts of a store we already have join that store's split,** so validation and test stay
  stores the model has never seen. A big chain that is already in several splits is split by
  shooting day. A new store goes to train, validation or test (about 80/10/10) as a whole.
- **Every model trains from the original base model on all training receipts,** old and new. Never
  keep training an earlier fine-tuned model on only the new ones: it would forget the old ones.
- **Compare models on the same test set.** `models.csv` keeps every score. Ship a model to the app
  only if it beats the one the app uses now.
- **Datasets never change.** `ml build` refuses an existing name; build a new one instead.
- **Spell stores the same way every time** (`Таврія В`, `Żabka`): the split goes by store name.

## Labeling on another computer (laptop)

Label Studio runs fully offline once its Docker image is downloaded, so you can label anywhere.
The PC stays the place where `ml` runs and the data lives; the laptop only shows the tasks.

1. **PC:** `uv run ml tasks --all --splits val,test` (or leave out `--splits` for everything).
   Receipts you already checked start from your answer, the others from the pre-filled one, and
   every item gets a suggested product.
2. Copy the PC's `files\` folder (photos + `tasks.json`) to the laptop.
3. **Laptop, with internet:** install Docker Desktop and run the same `docker run` command as on
   the PC, with the laptop's paths. Create a project, paste `label-studio/labeling_config.xml`,
   add the local-files storage, import `tasks.json`.
4. **Anywhere:** label at http://localhost:8080 (Docker Desktop must be running).
5. **Back home:** export JSON on the laptop, copy it to the PC, `uv run ml import-labels <file>`.

Label each receipt on one computer only: the last import wins.

## Step 6: the app's OCR export

The model must learn from the text the **app's** OCR produces, mistakes included, so this step
runs on the phone, in a development build.

1. `uv run ml ocr-photos <folder>` copies the usable **original** photos (not Label Studio's
   smaller copies: the app reads photos at up to 3200 px) into one flat folder, names unchanged, so
   `ml import-ocr` can match them. Put that folder where the phone can open it, for example in
   iCloud Drive, and download it on the phone (Files app, long-press the folder, **Download Now**).
2. In the app: shake the phone (or press `m` in the Expo terminal) → **Export OCR for training** →
   **Choose folder** → **Start reading**. Keep the screen on. Each photo takes a few seconds on a
   phone, about half a minute on an emulator. The screen shows the current step and its time. If a
   photo freezes the app, reload it (`r` in Metro) and start again: that photo is skipped from then
   on (to try it again, clear the app's storage or read it from another folder).
3. It writes `ocr-export.jsonl` into that folder. Stop whenever you like: starting again skips
   the photos already read. Add new photos to the folder later and it reads only those.
4. Copy `ocr-export.jsonl` to the PC and run `uv run ml import-ocr <path>`.

Each line holds the OCR rows (the model's input), the raw OCR lines, and what the rules parser made
of them, so `ml baseline` can score the rules without the phone.

## What the model sees and answers

[`src/ml/receipts/prompt.py`](src/ml/receipts/prompt.py) is the contract. The input is the OCR
rows, one per line. The answer is one JSON object:

```json
{"store": "Таврія В", "date": "2026-12-09", "time": "20:19", "currency": "UAH",
 "total": 469.0, "deposit": null,
 "items": [{"name": "Банан Кавендіш вага", "product": "banana", "qty": 0.348,
            "unit_price": 82.9, "discount": 0.04, "total": 28.81}]}
```

`product` is what the item is, in plain lower-case English, the way a person would name it in a
"what do I buy most" report: `cappuccino`, `milk`, `banana`, `trash bags`. No brand, size or
percent, so the same thing bought in different shops and countries adds up. The app groups
spending by it; `name` keeps the printed text.

### Labeling products

In Label Studio each item line has six columns:
`name | qty | unit_price | total | discount | product`, for example
`Кава Американо з молоком L | 1 | 73.99 | 73.99 | 0 | americano`. Pick the product name you would
want to see in the report, and use the same one every time (`cappuccino`, not sometimes
`capuccino large`). `ml import-labels` remembers every name → product pair in `products.csv`, and
`ml tasks` pre-fills it on the next receipts, so repeated items only need a glance.

When the app runs the model (llama.rn, ADR-005), it must send the same system prompt and the same
rows, or the model sees something it was not trained on. Change `PROMPT_VERSION` whenever the
prompt or the answer format changes, and retrain.

## Scores

The same code scores the rules parser, the base model and every fine-tuned model
([`src/ml/receipts/evaluate.py`](src/ml/receipts/evaluate.py)). Each is a share of the test
receipts:

| Score | Meaning |
|---|---|
| `valid_json` | the answer is a JSON object |
| `store`, `date`, `total`, `currency` | that field is right (store: close enough to the label) |
| `items_f1` | items found with the right total and a similar name (F1 over all items) |
| `products` | labeled items that were found **and** got the same product name ("cappuccino") |
| `adds_up` | the answer's items + deposit equal its total: when not, the app asks for a check (ADR-006) |
| `all_main` | store, date and total all right |

## Data folder layout

```
photos\            original photos, one sub-folder per batch
files\receipts\    rNNNN.jpg for Label Studio      files\tasks.json   tasks to import
manifest.csv       one row per photo: id, split, status, store, batch ...
prelabels\         optional pre-filled answers      labels\    checked labels, rNNNN.json
ocr\               the app's OCR, rNNNN.json        datasets\  one folder per dataset
runs\              predictions and scores per model models.csv every score, to compare
```

## Development

`uv run pytest`, `uv run ruff check .`, `uv run ruff format .`, `uv run mypy src`.
