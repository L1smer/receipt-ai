import type { CategoryKey } from "@/models/category";
import type { ParsedReceipt } from "@/models/receipt";

import { wordMatcher } from "./text";

// Shops common in Poland and Ukraine. The user's own choice for a shop always wins over this.
const shops: [CategoryKey, (text: string) => boolean][] = [
  [
    "dining",
    wordMatcher([
      "coffee*", "cafe", "caffe", "kawiarni*", "restaurac*", "bistro", "pizza*", "pizzer*", "kebab*",
      "sushi", "burger*", "mcdonald*", "kfc", "starbucks", "costa", "bar", "herbata", "cappuccino",
      "кафе", "ресторан*", "піца", "кав'ярн*", "кава",
    ]),
  ],
  [
    "groceries",
    wordMatcher([
      "żabka", "biedronka", "lidl", "aldi", "auchan", "carrefour", "kaufland", "dino", "netto",
      "stokrotka", "lewiatan", "jeronimo", "spar", "delikates*", "market*", "spożywcz*",
      "атб*", "сільпо", "новус", "таврія*", "фора", "метро", "продукти*", "універсам*",
    ]),
  ],
  [
    "transport",
    wordMatcher([
      "orlen", "shell", "circle k", "lotos", "uber", "bolt", "mpk", "ztm", "pkp", "intercity",
      "окко", "wog", "укрзалізниця", "паливо", "бензин",
    ]),
  ],
  [
    "health",
    wordMatcher(["apteka*", "rossmann", "hebe", "super-pharm", "аптека*", "watsons", "eva"]),
  ],
  ["home", wordMatcher(["ikea", "castorama", "leroy*", "obi", "jysk", "pepco", "епіцентр*"])],
  ["fun", wordMatcher(["cinema*", "kino", "empik", "multikino", "кіно*", "steam"])],
];

/** The shop's name decides. Failing that, the items, so a nameless cafe is still dining. */
export function guessCategory(receipt: ParsedReceipt): CategoryKey {
  const texts = [receipt.storeName ?? "", receipt.items.map((item) => item.name).join(" ")];
  for (const text of texts) {
    const match = shops.find(([, matches]) => matches(text));
    if (match) return match[0];
  }
  return "other";
}
