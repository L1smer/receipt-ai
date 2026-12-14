const LOOKALIKES: Record<string, string> = {
  А: "A", В: "B", С: "C", Е: "E", Н: "H", І: "I", К: "K", М: "M",
  О: "O", Р: "P", Т: "T", У: "Y", Х: "X", Ł: "L",
};

/**
 * Reduces text to a form where OCR's usual confusions no longer matter: upper case, no accents,
 * and Cyrillic letters that look Latin turned into Latin. Only for matching, never for display.
 */
export function fold(text: string): string {
  return text
    .toUpperCase()
    .normalize("NFD")
    .replace(/(?<!И|І)[̀-ͯ]/g, "") // keeps Й and Ї, which are letters of their own
    .normalize("NFC")
    .replace(/./gu, (ch) => LOOKALIKES[ch] ?? ch)
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Matches any of the words, written in their normal spelling, against folded text. Only whole words
 * match, so "tel" does not match "Telewizor". End a word with * to match any ending ("rabat*").
 * Words of six letters or more still match when OCR got one letter wrong ("DO ZAPKATY").
 */
export function wordMatcher(words: string[]): (text: string) => boolean {
  const alternatives = words.map((word) => {
    const spellings = withOneMisreading(fold(word.replace(/\*/g, ""))).join("|");
    return word.endsWith("*") ? `(?:${spellings})` : String.raw`(?:${spellings})(?!\p{L})`;
  });
  // \b does not work for Cyrillic, so a word boundary is "no letter next to it".
  const pattern = new RegExp(String.raw`(?<!\p{L})(?:${alternatives.join("|")})`, "u");
  return (text) => pattern.test(fold(text));
}

function withOneMisreading(word: string): string[] {
  if (countLetters(word) < 6) return [word];
  const letters = [...word];
  return letters.map((letter, i) =>
    letter === " " ? word : [...letters.slice(0, i), ".", ...letters.slice(i + 1)].join(""),
  );
}

export const countLetters = (text: string) => text.match(/\p{L}/gu)?.length ?? 0;
