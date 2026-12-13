/** What the three sign-up screens share. Only in memory, until the account exists. */
export type SignUpDraft = {
  name: string;
  email: string;
  weeklySummary: boolean;
  /** When another code may be asked for, in milliseconds since 1970. */
  resendAt: number;
  /** Given for the right code; step 3 needs it to create the account. */
  signupToken: string | null;
};

let draft: SignUpDraft | null = null;

export const signUpDraft = {
  get: (): SignUpDraft | null => draft,
  set(next: SignUpDraft) {
    draft = next;
  },
  update(changes: Partial<SignUpDraft>) {
    if (draft) draft = { ...draft, ...changes };
  },
  clear() {
    draft = null;
  },
};
