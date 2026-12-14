import { useCallback, useEffect, useState } from "react";

import type { PinaMessage } from "@/models/pina";
import { receiptRepository, userRepository } from "@/repositories";
import { ocrService, receiptParser } from "@/services";
import { pickPhoto } from "@/services/gallery/galleryService";
import { deletePhoto, photoUri, storePhoto } from "@/services/images/imageService";

import { currentUserId } from "./account";
import { scanReceipt, type Photo, type ScanDeps } from "./scanReceipt";

const deps: ScanDeps = {
  storePhoto,
  photoUri,
  ocr: ocrService,
  parser: receiptParser,
  receipts: receiptRepository,
  user: () => userRepository.get(currentUserId()),
  now: Date.now,
};

type State =
  | { phase: "ready" }
  | { phase: "reading"; photo: Photo }
  /** `receiptId` is null when not even the photo could be stored. */
  | { phase: "failed"; photo: Photo; receiptId: string | null };

type Model = { state: "ready" } | { state: "loading"; progress: number } | { state: "missing" };

/** `onRead` gets the id of a receipt that is ready for review. */
export function useScan(onRead: (receiptId: string) => void) {
  const [state, setState] = useState<State>({ phase: "ready" });
  const [model, setModel] = useState<Model>({ state: "loading", progress: 0 });

  // Get the model ready while the user is still aiming. The first time, it has to be downloaded.
  const prepareModel = useCallback(() => {
    setModel({ state: "loading", progress: 0 });
    ocrService
      .prepare("latin", (progress) => setModel({ state: "loading", progress }))
      .then(() => setModel({ state: "ready" }))
      .catch((error) => {
        console.warn("The reading model could not be loaded.", error);
        setModel({ state: "missing" });
      });
  }, []);
  useEffect(prepareModel, [prepareModel]);

  async function read(photo: Photo) {
    setState({ phase: "reading", photo });
    try {
      const { receiptId, readable } = await scanReceipt(deps, photo);
      if (readable) onRead(receiptId);
      else setState({ phase: "failed", photo, receiptId });
    } catch (error) {
      console.warn("The photo could not be stored.", error);
      setState({ phase: "failed", photo, receiptId: null });
    }
  }

  return {
    state,
    message: message(state, model),
    /** The reading model is not on the phone, and could not be downloaded. */
    isModelMissing: model.state === "missing",
    retryModel: prepareModel,
    read,

    async readFromGallery() {
      const uri = await pickPhoto();
      if (uri) await read({ uri, source: "gallery" });
    },

    /** Throws the unreadable photo away and goes back to the camera. */
    tryAgain() {
      if (state.phase === "failed" && state.receiptId) {
        const imagePath = receiptRepository.get(state.receiptId)?.imagePath;
        receiptRepository.discard(state.receiptId);
        if (imagePath) deletePhoto(imagePath);
      }
      setState({ phase: "ready" });
    },

    /** Keeps the unreadable photo, if there is one, and lets the user type the receipt in. */
    typeItIn() {
      const receiptId =
        state.phase === "failed" && state.receiptId
          ? state.receiptId
          : receiptRepository.createDraft({
              userId: currentUserId(),
              currencyCode: userRepository.get(currentUserId()).currencyCode,
              source: "manual",
            });
      onRead(receiptId);
    },
  };
}

/** Pina only speaks up when there is something to say. */
function message(state: State, model: Model): PinaMessage | null {
  if (state.phase === "failed") {
    return { mood: "worried", text: "I couldn't read that one. Try more light, or type it in." };
  }
  if (model.state === "missing") {
    return {
      mood: "worried",
      text: "I need the internet once, to learn how to read. After that I work offline.",
    };
  }
  if (model.state === "loading" && model.progress > 0 && model.progress < 1) {
    const percent = Math.round(model.progress * 100);
    return { mood: "thinking", text: `Learning how to read… ${percent}%. This happens only once.` };
  }
  if (state.phase === "reading") {
    return { mood: "focused", text: "Hold still… I'm reading it right here on your phone." };
  }
  return null;
}
