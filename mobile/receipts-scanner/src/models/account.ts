/** The signed-in person, as the backend knows them. */
export type Account = { id: string; email: string; name: string };

export const NAME_MAX_LENGTH = 50;

/** As the backend stores it: trimmed and lower case. */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

/** Catches typos only; the backend checks the address properly. */
export const looksLikeEmail = (email: string): boolean =>
  /^[^\s@.,]+(\.[^\s@.,]+)*@[^\s@.,]+(\.[^\s@.,]+)+$/.test(email.trim());
