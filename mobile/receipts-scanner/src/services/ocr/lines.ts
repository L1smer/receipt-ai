import type { OcrLine } from "@/models/receipt";

type Point = { x: number; y: number };

/** Corners in order: top left, top right, bottom right, bottom left. */
export type Detection = {
  text: string;
  confidence: number;
  quad: readonly [Point, Point, Point, Point];
};

export function toLine({ text, confidence, quad }: Detection): OcrLine {
  const [topLeft, topRight, , bottomLeft] = quad;
  const across = topRight.x - topLeft.x;
  return {
    text,
    confidence,
    x: quad.reduce((sum, point) => sum + point.x, 0) / 4,
    y: quad.reduce((sum, point) => sum + point.y, 0) / 4,
    width: Math.hypot(across, topRight.y - topLeft.y),
    height: Math.hypot(bottomLeft.x - topLeft.x, bottomLeft.y - topLeft.y),
    slope: across > 0 ? (topRight.y - topLeft.y) / across : 0,
  };
}
