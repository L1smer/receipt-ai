import type { OcrLine, Script } from "@/models/receipt";

import { createRulesParser } from "./rulesParser";
import { findIssues, itemNeedsReview } from "./validate";

const parser = createRulesParser(() => new Date(2026, 11, 9));

/** Lays text out like OCR would see it. "|" splits a row into separately detected pieces. */
function ocr(text: string, { confidence = 0.95 } = {}): OcrLine[] {
  return text
    .trim()
    .split("\n")
    .flatMap((row, i) =>
      row.split("|").map((part, column, parts) => {
        const piece = part.trim();
        const width = Math.min(piece.length * 11, 180);
        const start = column === 0 ? 20 : 20 + (560 * column) / (parts.length - 1);
        return { text: piece, confidence, x: start + width / 2, y: i * 40, width, height: 28, slope: 0 };
      }),
    );
}

const parse = (text: string, script: Script = "latin", options = {}) =>
  parser.parse(ocr(text, options), script);

const brief = (items: { name: string; totalMinor: number }[]) =>
  items.map((item) => [item.name, item.totalMinor]);

const polish = `
BIEDRONKA
Sklep nr 1234 ul. Długa 5
NIP 779-10-11-327
2026-12-08 | 18:42
PARAGON FISKALNY
Mleko UHT 3,2% 1L A | 2 x3,49 | 6,98A
Chleb zwykły C | 1 x4,50 | 4,50C
Pomidory kg C | 0,812 x9,99 | 8,11C
Ser gouda A | 1 x12,99 | 12,99A
OPUST Ser gouda | -3,00A
SPRZEDAŻ OPODATKOWANA A | 16,97
PTU A 23% | 3,17
SUMA PTU | 3,77
SUMA PLN | 29,58
KARTA PŁATNICZA | 29,58
`;

describe("a Polish receipt", () => {
  test("reads the store, date, currency and total", async () => {
    expect(await parse(polish)).toMatchObject({
      storeName: "BIEDRONKA",
      purchasedAt: "2026-12-08T18:42",
      currencyCode: "PLN",
      totalMinor: 2958,
    });
  });

  test("reads items, quantities and discounts", async () => {
    const { items } = await parse(polish);
    expect(brief(items)).toEqual([
      ["Mleko UHT 3,2% 1L", 698],
      ["Chleb zwykły", 450],
      ["Pomidory kg", 811],
      ["Ser gouda", 999],
    ]);
    expect(items[0]).toMatchObject({ quantityMilli: 2000, unitPriceMinor: 349 });
    expect(items[2]).toMatchObject({ quantityMilli: 812, unitPriceMinor: 999 });
    expect(items[3]).toMatchObject({ discountMinor: 300 });
  });

  test("passes validation", async () => {
    const receipt = await parse(polish);
    expect(findIssues(receipt)).toEqual([]);
    expect(receipt.items.some(itemNeedsReview)).toBe(false);
  });
});

describe("a Ukrainian receipt", () => {
  // The quantity is printed above the name, and the date at the bottom.
  const ukrainian = `
ТОВ "АТБ-МАРКЕТ"
вул. Хрещатик 1
2.000 X 45.90
Молоко 2,5% 900г | 91.80 А
Хліб Український | 32.50 А
СУМА | 124.30
ПДВ А = 20% | 20.72
КАРТКА | 124.30
ЧЕК 000123 08.12.2026 09:05:11
ФІСКАЛЬНИЙ ЧЕК
`;

  test("is read in full", async () => {
    const receipt = await parse(ukrainian, "cyrillic");
    expect(receipt).toMatchObject({
      storeName: "АТБ-МАРКЕТ",
      currencyCode: "UAH",
      totalMinor: 12430,
      purchasedAt: "2026-12-08T09:05",
    });
    expect(brief(receipt.items)).toEqual([
      ["Молоко 2,5% 900г", 9180],
      ["Хліб Український", 3250],
    ]);
    expect(receipt.items[0]).toMatchObject({ quantityMilli: 2000, unitPriceMinor: 4590 });
    expect(findIssues(receipt)).toEqual([]);
  });

  test("finds the total when OCR swaps in Latin look-alikes", async () => {
    // C, M and A here are Latin letters.
    const mixed = ukrainian.replace("СУМА", "CУMA");
    expect((await parse(mixed, "cyrillic")).totalMinor).toBe(12430);
  });
});

// Layouts copied from real receipts, with the people's names left out.
describe("real layouts", () => {
  test("Żabka: deposits are paid on top, and the discount summary is not a second discount", async () => {
    const receipt = await parse(`
Sklep "ŻABKA" nr Z9212
53-601 Wrocław, ul. Tęczowa 83A/U2
NIP 8941143598 | nr:38337
PARAGON FISKALNY
BAGIETKA HALLOWEEN STRIPS-C | 1szt. x12,99 12,99C
NAPOJ SPRITE 850ml-A | 1szt. x8,80 8,80A
SALATKA LUNCHBOX CEZAR-C | 1szt. x9,90 9,90C
OPUST SALATKA LUNCHBOX CEZAR-C | -1,00C
OPUSTY ŁĄCZNIE | -1,00
SPRZEDAŻ OPODATKOWANA A | 8,80
PTU A 23% | 1,65
SUMA PTU | 2,69
SUMA PLN | 30,69
OPAKOWANIA ZWROTNE WYDANIA
KAUCJA ZA BUT. PLASTIKOWA | 1 x0,50 0,50
OPAKOWANIA ZWROTNE SUMA | 0,50
DO ZAPŁATY | 31,19 PLN
ROZLICZENIE PŁATNOŚCI
INNA Karta kred. | 31,19 PLN
00145 #z9212-2 kasjer_2 | 2026-10-24 21:44
`);
    expect(receipt).toMatchObject({
      storeName: "ŻABKA",
      totalMinor: 3119,
      currencyCode: "PLN",
      purchasedAt: "2026-10-24T21:44",
    });
    expect(brief(receipt.items)).toEqual([
      ["BAGIETKA HALLOWEEN STRIPS", 1299],
      ["NAPOJ SPRITE 850ml", 880],
      ["SALATKA LUNCHBOX CEZAR", 890],
      ["KAUCJA ZA BUT. PLASTIKOWA", 50],
    ]);
    expect(findIssues(receipt)).toEqual([]);
  });

  test("a cafe: quantities like 1.0*13.00", async () => {
    const receipt = await parse(`
COFFEEOCEAN
PARAGON FISKALNY
Herbata klasyczna 360 ml 1.0*13.00 | 13.00A
Marokańska 1.0*18.00 | 18.00A
Sprzedaż opodatkowana A: | 31.00
SUMA: | PLN 31.00
DO ZAPŁATY: | 31.00
Karta: | 31.00
F81827 #0 | 23-10-2026 19:09
`);
    expect(brief(receipt.items)).toEqual([
      ["Herbata klasyczna 360 ml", 1300],
      ["Marokańska", 1800],
    ]);
    expect(findIssues(receipt)).toEqual([]);
  });

  test("Таврія В: price before quantity, discounts, and names over two rows", async () => {
    const receipt = await parse(
      `
ПП "ТАВРІЯ ПЛЮС"
УКРАЇНА, ОДЕСЬКА ОБЛ., М.ОДЕСА
ЧЕК № 214806
КАСИР: LANE2
Відд.
ШТРИХ-КОД: 4820226167631
Вершки Простонаше 20% 200 г
63,10× 1,000= | 63,10-А
ЗНИЖКА - | -17,68-А
В тому числі знижка КБ - 0,08 | ##
ШТРИХ-КОД: 4823130301764
Хліб КХ Литовський 475 г пол. наріз.
житній 42,60× 1,000= | 42,60-А
ЗНИЖКА - | -0,08-А
СУМА | 87,94 ГРН
ПДВ | *А 20,00% | 14,66
ЗНИЖКА 17,76
БЕЗГОТІВКОВА | 87,94 ГРН
#___214806 18.10.2026 20-56-00
`,
      "cyrillic",
    );
    expect(receipt).toMatchObject({
      storeName: "ТАВРІЯ ПЛЮС",
      totalMinor: 8794,
      purchasedAt: "2026-10-18T20:56",
    });
    expect(brief(receipt.items)).toEqual([
      ["Вершки Простонаше 20% 200 г", 4542],
      ["Хліб КХ Литовський 475 г пол. наріз житній", 4252],
    ]);
    expect(receipt.items[0]).toMatchObject({ quantityMilli: 1000, unitPriceMinor: 6310 });
    expect(findIssues(receipt)).toEqual([]);
    expect(receipt.items.some(itemNeedsReview)).toBe(false);
  });

  test("Roshen: the name, then quantity and price on the row below", async () => {
    const receipt = await parse(
      `
ДП "ІЗЮМІНКА"
Чек 879750 Z 603
ШК 308
Цукерка Galaretka kr
0,288 X 289,50 | 83,38 А
ШК 407
Цукерки шоколадні Dream
and love kr
0,096 X 1149,00 | 110,30 А
СУМА | 193,68 ГРН
ПДВ А 20,00% | 32,28
`,
      "cyrillic",
    );
    expect(brief(receipt.items)).toEqual([
      ["Цукерка Galaretka kr", 8338],
      ["Цукерки шоколадні Dream and love kr", 11030],
    ]);
    expect(receipt.items.some(itemNeedsReview)).toBe(false);
  });
});

test("a name on one row and its price on the next become one item", async () => {
  const { items } = await parse(`
SHOP
PARAGON FISKALNY
Kawa ziarnista 250 g
1 x 34,99 | 34,99A
SUMA PLN | 34,99
`);
  expect(brief(items)).toEqual([["Kawa ziarnista 250 g", 3499]]);
});

test("a barcode before the price is not a quantity", async () => {
  const { items } = await parse(
    "SHOP\nPARAGON FISKALNY\nMleko 5901234567890 x 3,49 | 3,49A\nSUMA PLN | 3,49",
  );
  expect(items).toMatchObject([{ name: "Mleko", quantityMilli: 1000, totalMinor: 349 }]);
});

test("an address is not taken for the shop's name", async () => {
  const { storeName } = await parse(`
ulProsta83A/U2
53-601 Wrocław
SKLEP BLUMIS
PARAGON FISKALNY
`);
  expect(storeName).toBe("BLUMIS");
});

test("a total printed below its label is found", async () => {
  expect((await parse("SHOP\nBułka | 1,20\nDO ZAPŁATY\n1,20")).totalMinor).toBe(120);
});

test("thousands and a letter O read as zero still make a price", async () => {
  const { items, totalMinor } = await parse("SHOP\nTelewizor | 1 299,OO A\nSUMA PLN | 1 299,00");
  expect(items[0].totalMinor).toBe(129900);
  expect(totalMinor).toBe(129900);
});

test("products that start like a keyword are still items", async () => {
  // "tel", "cash", "ul" and "vat" are keywords.
  const { items } = await parse(
    "SHOP\nTelewizor | 9,00\nCashew | 8,00\nUlubiona kawa | 7,00\nVatrushka | 6,00\nTOTAL | 30,00",
  );
  expect(items).toHaveLength(4);
});

test("a date in the future is a misreading, so it is dropped", async () => {
  expect((await parse("SHOP\n2036-12-08\nSUMA PLN | 1,00")).purchasedAt).toBeNull();
});

test("a blank photo gives an empty receipt and says what is missing", async () => {
  const receipt = await parser.parse([], "latin");
  expect(receipt.items).toEqual([]);
  expect(findIssues(receipt)).toEqual(["no_items", "missing_total", "missing_date"]);
});

test("a wrong sum and a badly read line are flagged", async () => {
  const receipt = await parse("SHOP\nOliwa | 8,90\nSUMA PLN | 9,90", "latin", { confidence: 0.4 });
  expect(findIssues(receipt)).toContain("items_do_not_add_up");
  expect(itemNeedsReview(receipt.items[0])).toBe(true);
});

test("a line whose quantity and price disagree is flagged", async () => {
  const { items } = await parse("SHOP\nMleko | 2 x3,49 | 8,98\nSUMA PLN | 8,98");
  expect(itemNeedsReview(items[0])).toBe(true);
});
