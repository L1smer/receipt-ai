import type { PinaMood } from "@/models/pina";

/** A round eye is a dot with a highlight; a closed eye is a drawn curve. */
type Eye = { kind: "dot"; x: number; y: number } | { kind: "curve"; d: string };

export type Face = {
  left: Eye;
  right: Eye;
  mouth: string;
  /** Set only when the mouth is open. */
  mouthFill?: string;
  /** Left and right eyebrow. */
  brows?: [string, string];
};

const dot = (x: number, y: number): Eye => ({ kind: "dot", x, y });
const curve = (d: string): Eye => ({ kind: "curve", d });

/** Coordinates are in Pina's 120 x 160 viewBox. */
export const faces: Record<PinaMood, Face> = {
  happy: {
    left: dot(48, 108),
    right: dot(72, 108),
    mouth: "M51 119 Q60 128 69 119",
  },
  wink: {
    left: dot(48, 108),
    right: curve("M66 110 Q72 104 78 110"),
    mouth: "M51 119 Q61 128 70 118",
  },
  focused: {
    left: dot(48, 109),
    right: dot(72, 109),
    mouth: "M56 121 Q60 125 64 121",
    brows: ["M42 101 L52 103", "M78 101 L68 103"],
  },
  thinking: {
    left: dot(50, 105),
    right: dot(74, 105),
    mouth: "M54 122 L66 120",
    brows: ["M43 98 L54 98", "M67 96 L78 100"],
  },
  worried: {
    left: dot(48, 109),
    right: dot(72, 109),
    mouth: "M51 124 Q60 116 69 124",
    brows: ["M41 103 L52 99", "M79 103 L68 99"],
  },
  celebrate: {
    left: curve("M42 110 Q48 102 54 110"),
    right: curve("M66 110 Q72 102 78 110"),
    mouth: "M49 117 Q60 133 71 117 Z",
    mouthFill: "#7A2E1C",
  },
};

/** The small arcs on the skin: one per diamond, inside the body and clear of the face. */
function buildSkinTicks(): string {
  const ticks: string[] = [];
  for (let c = -126; c <= 64; c += 20) {
    for (let d = 86; d <= 266; d += 20) {
      const x = (c + d) / 2;
      const y = (d - c) / 2;
      const body = ((x - 60) / 40) ** 2 + ((y - 108) / 48) ** 2;
      const face = ((x - 60) / 22) ** 2 + ((y - 113) / 14) ** 2;
      if (body < 1.1 && face > 1) {
        ticks.push(`M${x - 4} ${y + 2} Q${x} ${y - 2} ${x + 4} ${y + 2}`);
      }
    }
  }
  return ticks.join(" ");
}

export const skinTicks = buildSkinTicks();
