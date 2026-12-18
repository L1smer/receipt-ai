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

/**
 * Kept in the app's storage: the photo being read, and the photos that froze an earlier run.
 * A photo that never finishes (the OCR hangs, the app is reloaded) is skipped on the next start.
 */
const PROGRESS = "ocr-export-progress.json";
type Progress = { folder: string; current: string | null; skipped: string[] };

function readProgress(folder: Directory): Progress {
  const file = new File(Paths.document, PROGRESS);
  try {
    const saved = JSON.parse(file.textSync()) as Progress;
    if (saved.folder === folder.uri) return saved;
  } catch {
    // None yet.
  }
  return { folder: folder.uri, current: null, skipped: [] };
}

function saveProgress(progress: Progress) {
  const file = new File(Paths.document, PROGRESS);
  if (!file.exists) file.create();
  file.write(JSON.stringify(progress));
}

export type Step = "preparing" | "latin" | "cyrillic" | "parsing";

type State =
  | { phase: "idle" }
  | { phase: "ready"; folder: string; done: number; toRead: number; skipped: number }
  | {
      phase: "reading";
      folder: string;
      done: number;
      total: number;
      current: string;
      step: Step;
      stepStartedAt: number;
      skipped: string[];
    }
  | {
      phase: "finished";
      folder: string;
      done: number;
      failed: string[];
      firstError?: string;
      skipped: string[];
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
      setState(await ready(picked));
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
      const found = await look(picked);
      const { records, output } = found;
      const progress = recoverProgress(picked, records);
      const photos = found.photos.filter((photo) => !progress.skipped.includes(photo.name));
      const failed: string[] = [];
      let firstError: string | undefined;
      for (const [index, photo] of photos.entries()) {
        if (stop.current) break;
        let stepStartedAt = Date.now();
        const show = (step: Step) => {
          const now = Date.now();
          if (step !== "preparing") {
            console.log(`OCR export: ${photo.name} took ${now - stepStartedAt} ms before ${step}.`);
          }
          stepStartedAt = now;
          setState({
            phase: "reading",
            folder: picked.name,
            done: index,
            total: photos.length,
            current: photo.name,
            step,
            stepStartedAt: now,
            skipped: progress.skipped,
          });
        };
        show("preparing");
        // Marked before reading, so a photo that freezes the app is skipped next time.
        progress.current = photo.name;
        saveProgress(progress);
        // A copy in the cache: the folder may be a cloud or content URI the image tools can't open.
        // Copied by bytes, because File.copy can't read a content:// URI (an Android folder picked
        // with the system picker).
        const copy = new File(Paths.cache, `ocr-export-${index}-${photo.name}`);
        try {
          if (copy.exists) copy.delete();
          copy.create();
          copy.write(await photo.bytes());
          records.push(await readForDataset(tracked(show), { name: photo.name, uri: copy.uri }));
          console.log(`OCR export: ${photo.name} done.`);
          // Written after every photo, so a crash or a locked phone loses at most one.
          output.write(toJsonl(records));
        } catch (error) {
          console.warn(`Could not read ${photo.name}.`, error);
          failed.push(photo.name);
          firstError ??= error instanceof Error ? error.message : String(error);
        } finally {
          if (copy.exists) copy.delete();
          progress.current = null;
          saveProgress(progress);
        }
      }
      setState({
        phase: "finished",
        folder: picked.name,
        done: records.length,
        failed,
        firstError,
        skipped: progress.skipped,
        stopped: stop.current,
      });
    } catch (error) {
      setState({ phase: "failed", message: String(error) });
    }
  }, []);

  /** Gives the photos that froze earlier runs another try (after an OCR fix, for example). */
  const retrySkipped = useCallback(async () => {
    const picked = folder.current;
    if (!picked) return;
    saveProgress({ folder: picked.uri, current: null, skipped: [] });
    setState(await ready(picked));
  }, []);

  const requestStop = useCallback(() => {
    stop.current = true;
  }, []);

  return { state, chooseFolder, start, stop: requestStop, retrySkipped };
}

async function ready(picked: Directory): Promise<State> {
  const { records, photos } = await look(picked);
  const { skipped } = recoverProgress(picked, records);
  return {
    phase: "ready",
    folder: picked.name,
    done: records.length,
    toRead: photos.filter((photo) => !skipped.includes(photo.name)).length,
    skipped: skipped.length,
  };
}

/** The OCR steps of one photo, reported to the screen so a slow or frozen step shows. */
function tracked(show: (step: Step) => void): ExportDeps {
  return {
    preparePhoto: uprightForReading,
    ocr: {
      modelIds: ocrService.modelIds,
      prepare: (script, onProgress) => ocrService.prepare(script, onProgress),
      recognize: (uri, script) => {
        show(script);
        return ocrService.recognize(uri, script);
      },
    },
    parser: {
      modelId: receiptParser.modelId,
      parse: (lines, script) => {
        show("parsing");
        return receiptParser.parse(lines, script);
      },
    },
    now: Date.now,
  };
}

/** A photo still marked as being read never finished last time: it is skipped from now on. */
function recoverProgress(folder: Directory, records: OcrRecord[]): Progress {
  const progress = readProgress(folder);
  const froze = progress.current;
  if (froze && !records.some((record) => record.file === froze) && !progress.skipped.includes(froze)) {
    console.warn(`OCR export: ${froze} did not finish last time, so it is skipped.`);
    progress.skipped.push(froze);
  }
  progress.current = null;
  saveProgress(progress);
  return progress;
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
