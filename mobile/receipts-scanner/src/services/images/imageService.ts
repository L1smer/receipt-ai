import { CryptoDigestAlgorithm, digest, randomUUID } from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import type { ReceiptImage } from "@/models/receipt";

import { cropArea, type Area, type Size } from "./cropArea";

const FOLDER = "receipts";
/** Below this, small print starts to get lost. Above it, the photo takes too much memory. */
const MAX_SIDE = 3200;

/** The frame on screen and the camera preview it was drawn on. */
export type Framing = { preview: Size; frame: Area };

/** Turns the photo upright, crops it to the frame and keeps it in the app's own storage. */
export async function storePhoto(uri: string, framing?: Framing): Promise<ReceiptImage> {
  const upright = await ImageManipulator.manipulate(uri).renderAsync();
  const area = framing
    ? cropArea(upright, framing.preview, framing.frame)
    : { x: 0, y: 0, width: upright.width, height: upright.height };

  const context = ImageManipulator.manipulate(upright).crop({
    originX: area.x,
    originY: area.y,
    width: area.width,
    height: area.height,
  });
  if (Math.max(area.width, area.height) > MAX_SIDE) {
    context.resize(area.width > area.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const image = await context.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });

  new Directory(Paths.document, FOLDER).create({ intermediates: true, idempotent: true });
  const path = `${FOLDER}/${randomUUID()}.jpg`;
  const file = new File(saved.uri);
  const hash = await digest(CryptoDigestAlgorithm.SHA256, await file.bytes());
  file.move(new File(Paths.document, path));

  return {
    path,
    sha256: Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join(""),
    width: saved.width,
    height: saved.height,
  };
}

export const photoUri = (path: string) => new File(Paths.document, path).uri;

/** Deletes all stored photos except these, also ones left behind by receipts deleted earlier. */
export function deletePhotosExcept(paths: string[]): void {
  const folder = new Directory(Paths.document, FOLDER);
  if (!folder.exists) return;
  const kept = new Set(paths);
  for (const file of folder.list()) {
    if (file instanceof File && !kept.has(`${FOLDER}/${file.name}`)) file.delete();
  }
}

export function deletePhoto(path: string): void {
  const file = new File(Paths.document, path);
  if (file.exists) file.delete();
}
