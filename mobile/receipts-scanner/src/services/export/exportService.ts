import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** One file, written over by the next export. It stays, because the other app may read it later. */
const exportFile = () => new File(Paths.cache, "receipts.csv");

/** Opens the share sheet, to save the file or send it. Resolves when the sheet closes. */
export async function shareCsv(csv: string): Promise<void> {
  const file = exportFile();
  file.create({ overwrite: true });
  file.write(csv);
  await Sharing.shareAsync(file.uri, {
    mimeType: "text/csv",
    UTI: "public.comma-separated-values-text",
    dialogTitle: "Export receipts",
  });
}

export function deleteExport(): void {
  const file = exportFile();
  if (file.exists) file.delete();
}
