import type { OcrLine } from "@/models/receipt";

import { groupRows } from "./rows";

/** Four rows of a name and a price. `bend` gives the slope of a row at a horizontal position. */
function page(bend: (x: number) => number): OcrLine[] {
  const drop = (x: number) => {
    let y = 0;
    for (let at = 0; at < x; at += 10) y += bend(at) * 10;
    return y;
  };
  const piece = (text: string, x: number, y: number): OcrLine => ({
    text,
    confidence: 0.9,
    x,
    y: y + drop(x),
    width: 160,
    height: 40, // OCR boxes are taller than the text, and here as tall as the gap between rows
    slope: bend(x),
  });
  return ["Mleko", "Chleb", "Masło", "Jajka"].flatMap((name, i) => [
    piece(name, 100, i * 40),
    piece(`${i + 1},99`, 640, i * 40),
  ]);
}

const expected = ["Mleko 1,99", "Chleb 2,99", "Masło 3,99", "Jajka 4,99"];

test.each([0, 0.1, -0.1, 0.27])("rows stay together on a photo with a slope of %d", (slope) => {
  expect(groupRows(page(() => slope)).map((row) => row.text)).toEqual(expected);
});

test("rows stay together on curled paper", () => {
  // Level on the left and steep on the right, like a receipt that curls up at one edge.
  expect(groupRows(page((x) => -0.0002 * x)).map((row) => row.text)).toEqual(expected);
});

test("an empty page is fine", () => {
  expect(groupRows([])).toEqual([]);
});
