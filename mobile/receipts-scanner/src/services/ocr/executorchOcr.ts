import { createOcr, models, type Ocr, type OcrModel } from "@react-native-ocr/core";
import { AlphaType, ColorType, Skia } from "@shopify/react-native-skia";
import { download, setTelemetryEnabled } from "react-native-executorch";
import type { ImageBuffer } from "react-native-executorch/cv";

import type { Script } from "@/models/receipt";

import type { OcrService } from "./OcrService";
import { toLine } from "./lines";

// The app promises that nothing leaves the phone, so the library's download analytics are off.
setTelemetryEnabled(false);

// PP-OCRv6 reads Polish best but has no Cyrillic letters, so Ukrainian uses EasyOCR, which is weaker
// (ADR-004). XNNPACK runs on every phone and on the emulator.
const ocrModels: Record<Script, OcrModel> = {
  latin: models.ocr.PADDLE.PPOCRV6_SMALL.XNNPACK,
  cyrillic: models.ocr.EASYOCR.CYRILLIC.XNNPACK,
};

export function createExecutorchOcr(): OcrService {
  // One model in memory at a time: together they are too much for a small phone.
  let loaded: { script: Script; ocr: Ocr } | null = null;

  async function load(script: Script, onProgress?: (progress: number) => void): Promise<Ocr> {
    if (loaded?.script === script) return loaded.ocr;
    const localModel = await download(ocrModels[script], { onProgress });
    loaded?.ocr.dispose();
    loaded = null;
    const ocr = await createOcr(localModel);
    loaded = { script, ocr };
    return ocr;
  }

  // One call at a time, so a model is never loaded twice or released while it is reading.
  let queue: Promise<unknown> = Promise.resolve();
  function inTurn<T>(task: () => Promise<T>): Promise<T> {
    const result = queue.then(task);
    queue = result.catch(() => {});
    return result;
  }

  return {
    modelIds: { latin: "ppocr-v6-small", cyrillic: "easyocr-cyrillic" },
    prepare: (script, onProgress) =>
      inTurn(async () => {
        await load(script, onProgress);
      }),
    recognize: (imageUri, script) =>
      inTurn(async () => {
        const ocr = await load(script);
        const { detections } = await ocr.runOcr(await readPixels(imageUri));
        return detections.map(toLine);
      }),
  };
}

async function readPixels(uri: string): Promise<ImageBuffer> {
  const image = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(uri));
  if (!image) throw new Error("The photo could not be opened.");
  const width = image.width();
  const height = image.height();
  const data = image.readPixels(0, 0, {
    width,
    height,
    colorType: ColorType.RGBA_8888,
    alphaType: AlphaType.Unpremul,
  });
  image.dispose();
  if (!(data instanceof Uint8Array)) throw new Error("The photo could not be read.");
  return { data, width, height, format: "rgba", layout: "hwc" };
}
