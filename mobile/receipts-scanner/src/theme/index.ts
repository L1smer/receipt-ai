/** Design tokens from the "Receipt Scanner App Design" boards (concept A). */

export const colors = {
  forest: "#0B3A22", // ground
  forestDeep: "#072A18", // scanner ground, tab bar
  moss: "#134A2E", // cards
  mossLine: "#1F5A3B", // dividers inside cards
  mossOutline: "#2E6A48", // outlines on the ground colour
  cream: "#F2E8D5", // text, light ground
  creamLine: "#C9BFA8", // outlines on cream
  ink: "#10251A", // text on cream and pineapple
  textSoft: "#C9D8CD",
  textMuted: "#A9C2B0",
  textDisabled: "#8FA898",
  placeholder: "#7F9A88",
  pineapple: "#F2B33A", // main action, AI
  leaf: "#5DAE44", // success
  leafDark: "#2F6B45", // small headings on cream
  mint: "#9BD67F", // success text on the ground colour
  blush: "#F08A5D", // warnings
  blushSoft: "#F7A982", // warning text on the ground colour
  danger: "#E5673A", // deletes for good
  camera: "#3A3530", // behind the camera preview
} as const;

export const fonts = {
  regular: "Manrope_400Regular",
  medium: "Manrope_500Medium",
  semibold: "Manrope_600SemiBold",
  bold: "Manrope_700Bold",
  extrabold: "Manrope_800ExtraBold",
  display: "Unbounded_700Bold",
  displayHeavy: "Unbounded_800ExtraBold",
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const radii = { sm: 12, md: 16, lg: 24, xl: 32, pill: 999 } as const;
