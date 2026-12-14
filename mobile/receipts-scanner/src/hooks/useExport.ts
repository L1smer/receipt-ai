import { useState } from "react";

import { receiptRepository } from "@/repositories";
import { shareCsv } from "@/services/export/exportService";

import { currentUserId } from "./account";
import { receiptsToCsv } from "./receiptsCsv";

/** Saves or sends all receipts as a CSV file. Works offline. */
export function useExport() {
  const [isExporting, setExporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  return {
    isExporting,
    /** Why there is no file. */
    notice,

    async exportReceipts() {
      if (isExporting) return;
      const receipts = receiptRepository.listForExport(currentUserId());
      if (receipts.length === 0) {
        setNotice("There are no receipts to export yet.");
        return;
      }
      setNotice(null);
      setExporting(true);
      try {
        await shareCsv(receiptsToCsv(receipts));
      } catch (error) {
        console.warn("The receipts could not be exported.", error);
        setNotice("The file could not be made. Please try again.");
      }
      setExporting(false);
    },
  };
}
