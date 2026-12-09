/** "Żabka", "ZABKA" and "żabka " are the same shop. OCR often misses the dots and tails. */
export function normalizeStoreName(name: string): string {
  return name
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
