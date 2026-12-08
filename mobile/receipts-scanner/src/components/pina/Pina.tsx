import Svg, { ClipPath, Defs, Ellipse, G, Path } from "react-native-svg";

import type { PinaMood } from "@/models/pina";

import { faces, skinTicks, type Face } from "./moods";

type Props = {
  mood?: PinaMood;
  /** Width in points. The height is always 4/3 of it. */
  size?: number;
  /** Sparkles around the leaves. */
  glow?: boolean;
};

/** Pina the pineapple: the on-device AI's face. Vectors come from the design's Pina board. */
export function Pina({ mood = "happy", size = 120, glow = false }: Props) {
  const face = faces[mood];

  return (
    <Svg
      width={size}
      height={Math.round((size * 4) / 3)}
      viewBox="0 0 120 160"
      accessibilityRole="image"
      accessibilityLabel={`Pina the pineapple, ${mood}`}
    >
      <Defs>
        <ClipPath id="pina-body">
          <Ellipse cx={60} cy={108} rx={40} ry={48} />
        </ClipPath>
      </Defs>

      {glow && (
        <G fill="#FFE08A">
          <Path d="M14 26 Q14 34 22 34 Q14 34 14 42 Q14 34 6 34 Q14 34 14 26Z" />
          <Path d="M106 14 Q106 20 112 20 Q106 20 106 26 Q106 20 100 20 Q106 20 106 14Z" />
          <Path d="M110 57 Q110 62 115 62 Q110 62 110 67 Q110 62 105 62 Q110 62 110 57Z" />
        </G>
      )}

      {/* Leaves */}
      <G stroke="#2A1A0E" strokeWidth={2.4} strokeLinejoin="round">
        <Path d="M54 64 C40 62 24 56 10 44 C30 42 46 48 58 58 Z" fill="#4E9A36" />
        <Path d="M66 64 C80 62 96 56 110 44 C90 42 74 48 62 58 Z" fill="#4E9A36" />
        <Path d="M57 62 C42 52 30 36 26 14 C42 26 54 40 62 56 Z" fill="#6CBF4A" />
        <Path d="M63 62 C78 52 90 36 94 14 C78 26 66 40 58 56 Z" fill="#6CBF4A" />
        <Path d="M60 64 C50 46 49 24 60 2 C71 24 70 46 60 64 Z" fill="#86D05C" />
        <Path d="M50 68 C42 58 36 48 34 36 C44 44 52 54 58 64 Z" fill="#5DAE44" />
        <Path d="M70 68 C78 58 84 48 86 36 C76 44 68 54 62 64 Z" fill="#5DAE44" />
      </G>
      <G fill="none" stroke="#A8E07F" strokeWidth={1.4} strokeLinecap="round" opacity={0.8}>
        <Path d="M60 12 C57 28 57 42 60 56" />
        <Path d="M33 26 C40 38 48 48 56 56" />
        <Path d="M87 26 C80 38 72 48 64 56" />
      </G>

      {/* Body */}
      <Ellipse cx={60} cy={108} rx={40} ry={48} fill="#E3881F" />
      <G clipPath="url(#pina-body)">
        <Ellipse cx={52} cy={102} rx={34} ry={44} fill="#F4B53B" />
        <Ellipse cx={44} cy={90} rx={12} ry={18} fill="#FAD06A" opacity={0.7} />
        <Path d={skinTicks} fill="none" stroke="#9A5410" strokeWidth={1.7} strokeLinecap="round" />
        <G stroke="#6B3A0C" strokeWidth={1.9} fill="none" strokeLinecap="round">
          <Path d="M-60 56L50 166 M-40 56L70 166 M-20 56L90 166 M0 56L110 166 M20 56L130 166 M40 56L150 166 M60 56L170 166 M80 56L190 166" />
          <Path d="M180 56L70 166 M160 56L50 166 M140 56L30 166 M120 56L10 166 M100 56L-10 166 M80 56L-30 166 M60 56L-50 166 M40 56L-70 166" />
        </G>
      </G>
      <Ellipse cx={60} cy={108} rx={40} ry={48} fill="none" stroke="#2A1A0E" strokeWidth={3.5} />

      {/* Face */}
      <G stroke="#140A03" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {face.brows?.map((d) => <Path key={d} d={d} strokeWidth={3.5} />)}
        <Path d={face.mouth} strokeWidth={4.8} fill={face.mouthFill ?? "none"} />
      </G>
      <Eye eye={face.left} />
      <Eye eye={face.right} />
    </Svg>
  );
}

function Eye({ eye }: { eye: Face["left"] }) {
  if (eye.kind === "curve") {
    return <Path d={eye.d} stroke="#140A03" strokeWidth={4.8} strokeLinecap="round" fill="none" />;
  }
  const { x, y } = eye;
  return (
    <G strokeLinecap="round" fill="none">
      <Path d={`M${x} ${y} L${x} ${y + 1}`} stroke="#140A03" strokeWidth={13} />
      <Path d={`M${x - 2.2} ${y - 2.2} L${x - 2.2} ${y - 2}`} stroke="#FFF6DF" strokeWidth={3} />
    </G>
  );
}
