/** What the two sign-up screens share. Only in memory, until the account exists. */
export type SignUpDraft = { name: string; email: string };

let draft: SignUpDraft | null = null;

export const signUpDraft = {
  get: (): SignUpDraft | null => draft,
  set(next: SignUpDraft) {
    draft = next;
  },
  clear() {
    draft = null;
  },
};
