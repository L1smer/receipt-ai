import { useState } from "react";

import { receiptRepository } from "@/repositories";

import { currentUserId, deleteAccount } from "./account";
import { authMessage } from "./authMessages";
import { countMonths, isDeleteConfirmed } from "./profile";

function load() {
  const saved = receiptRepository.listSaved(currentUserId());
  return {
    receiptCount: saved.length + receiptRepository.listUnfinished(currentUserId()).length,
    monthCount: countMonths(saved),
  };
}

/** Once the account is deleted nobody is signed in, and the app moves to the welcome screen by itself. */
export function useDeleteAccount() {
  const [lost] = useState(load);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setDeleting] = useState(false);
  const canDelete = isDeleteConfirmed(typed);

  return {
    /** What will be gone. */
    ...lost,
    typed,
    canDelete,
    isDeleting,
    error,

    setTyped(value: string) {
      setTyped(value);
      setError(null);
    },

    async deleteAccount() {
      if (!canDelete || isDeleting) return;
      setDeleting(true);
      setError(null);
      try {
        await deleteAccount();
      } catch (cause) {
        setError(authMessage(cause));
        setDeleting(false);
      }
    },
  };
}
