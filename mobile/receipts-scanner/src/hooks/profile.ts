/** "Oct", or "Oct 2025" for another year than this one. */
export function describeMonth(date: Date, now: Date): string {
  const isThisYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString("en-US", {
    month: "short",
    year: isThisYear ? undefined : "numeric",
  });
}

/** How many different months the receipts are from. */
export const countMonths = (receipts: { purchasedAt: string }[]): number =>
  new Set(receipts.map(({ purchasedAt }) => purchasedAt.slice(0, 7))).size;

/** What the user has to type before the account can be deleted. */
export const DELETE_WORD = "DELETE";

export const isDeleteConfirmed = (typed: string): boolean =>
  typed.trim().toUpperCase() === DELETE_WORD;
