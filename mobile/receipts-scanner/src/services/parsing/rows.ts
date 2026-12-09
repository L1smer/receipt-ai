import type { OcrLine } from "@/models/receipt";

export type Row = { text: string; confidence: number };

const left = (line: OcrLine) => line.x - line.width / 2;
const right = (line: OcrLine) => line.x + line.width / 2;

/**
 * OCR returns an item's name and its price as separate pieces. This puts the pieces of each printed
 * row back together by following the slope of the text from one piece to the next. The slope is
 * taken piece by piece, because curled paper bends rows that a single rotation cannot level.
 */
export function groupRows(lines: OcrLine[]): Row[] {
  const slopeOf = slopes(lines);
  const rows: OcrLine[][] = [];

  for (const line of [...lines].sort((a, b) => left(a) - left(b))) {
    let best: OcrLine[] | null = null;
    let bestOffset = Infinity;
    for (const row of rows) {
      const last = row[row.length - 1];
      const slope = (slopeOf(last) + slopeOf(line)) / 2;
      const offset = Math.abs(line.y - (last.y + slope * (line.x - last.x)));
      const height = Math.min(line.height, last.height);
      const overlaps = left(line) < right(last) - height / 2;
      if (offset < height * 0.4 && !overlaps && offset < bestOffset) {
        best = row;
        bestOffset = offset;
      }
    }
    if (best) best.push(line);
    else rows.push([line]);
  }

  // On a turned photo a row's height on the page is where it would meet the left edge.
  const tilt = median(lines.map(slopeOf));
  const position = ([first]: OcrLine[]) => first.y - tilt * first.x;

  return rows
    .sort((a, b) => position(a) - position(b))
    .map((row) => ({
      text: row.map((line) => line.text.trim()).join(" "),
      confidence: Math.min(...row.map((line) => line.confidence)),
    }));
}

const distance = (a: OcrLine, b: OcrLine) => Math.hypot(a.x - b.x, a.y - b.y);

/** Short pieces such as "-1,00" give no reliable slope, so they borrow it from their neighbours. */
function slopes(lines: OcrLine[]): (line: OcrLine) => number {
  const isReliable = (line: OcrLine) => line.width >= line.height * 3;
  const reliable = lines.filter(isReliable);

  return (line) => {
    if (isReliable(line) || reliable.length === 0) return line.slope;
    const nearest = [...reliable]
      .sort((a, b) => distance(a, line) - distance(b, line))
      .slice(0, 2);
    return nearest.reduce((sum, { slope }) => sum + slope, 0) / nearest.length;
  };
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}
