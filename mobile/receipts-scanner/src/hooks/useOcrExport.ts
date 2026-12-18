import { Directory, File, Paths } from "expo-file-system";
import { useCallback, useRef, useState } from "react";

import { ocrService, receiptParser } from "@/services";
import { uprightForReading } from "@/services/images/imageService";

import {
  EXPORT_FILE,
  parseExport,
  photosToRead,
  readForDataset,
  toJsonl,
  type ExportDeps,
  type OcrRecord,
} from "./ocrExport";

const deps: ExportDeps = {
  preparePhoto: uprightForReading,
  ocr: ocrService,
  parser: receiptParser,
  now: Date.now,
};

type State =
  | { phase: "idle" }
  | { phase: "ready"; folder: string; done: number; toRead: number }
  | { phase: "reading"; folder: string; done: number; total: number; current: string }
  | {
      phase: "finished";
      folder: string;
      done: number;
      failed: string[];
      firstError?: string;
      stopped: boolean;
    }
  | { phase: "failed"; message: string };

/** The developer screen that writes the OCR text of a folder of photos (hooks/ocrExport.ts). */
export function useOcrExport() {
  const [state, setState] = useState<State>({ phase: "idle" });
  const folder = useRef<Directory | null>(null);
  const stop = useRef(false);

  const chooseFolder = useCallback(async () => {
    try {
      const picked = await Directory.pickDirectoryAsync();
      folder.current = picked;
      const { records, photos } = await look(picked);
      setState({ phase: "ready", folder: picked.name, done: records.length, toRead: photos.length });
    } catch (error) {
      // Closing the picker without a choice also lands here.
      console.warn("No folder.", error);
      setState({ phase: "idle" });
    }
  }, []);

  const start = useCallback(async () => {
    const picked = folder.current;
    if (!picked) return;
    stop.current = false;
    try {
      const { records, photos, output } = await look(picked);
      const failed: string[] = [];
      let firstError: string | undefined;
      for (const [index, photo] of photos.entries()) {
        if (stop.current) break;
        setState({
          phase: "reading",
          folder: picked.name,
          done: index,
          total: photos.length,
          current: photo.name,
        });
        // A copy in the cache: the folder may be a cloud or content URI the image tools can't open.
        // Copied by bytes, because File.copy can't read a content:// URI (an Android folder picked
        // with the system picker).
        const copy = new File(Paths.cache, `ocr-export-${index}-${photo.name}`);
        try {
          if (copy.exists) copy.delete();
          copy.create();
          copy.write(await photo.bytes());
          records.push(await readForDataset(deps, { name: photo.name, uri: copy.uri }));
          // Written after every photo, so a crash or a locked phone loses at most one.
          output.write(toJsonl(records));
        } catch (error) {
          console.warn(`Could not read ${photo.name}.`, error);
          failed.push(photo.name);
          firstError ??= error instanceof Error ? error.message : String(error);
        } finally {
          if (copy.exists) copy.delete();
        }
      }
      setState({
        phase: "finished",
        folder: picked.name,
        done: records.length,
        failed,
        firstError,
        stopped: stop.current,
      });
    } catch (error) {
      setState({ phase: "failed", message: String(error) });
    }
  }, []);

  const requestStop = useCallback(() => {
    stop.current = true;
  }, []);

  return { state, chooseFolder, start, stop: requestStop };
}

async function look(folder: Directory) {
  const entries = folder.list();
  const existing = entries.find(
    (entry): entry is File => entry instanceof File && entry.name === EXPORT_FILE,
  );
  const records: OcrRecord[] = existing ? parseExport(await existing.text()) : [];
  const files = entries.filter((entry): entry is File => entry instanceof File);
  const output = existing ?? folder.createFile(EXPORT_FILE, "application/x-ndjson");
  return { records, photos: photosToRead(files, records), output };
}
