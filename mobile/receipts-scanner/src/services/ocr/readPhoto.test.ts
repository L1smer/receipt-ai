import type { OcrLine, Script } from "@/models/receipt";

import type { OcrService } from "./OcrService";
import { readPhoto } from "./readPhoto";

const line = (text: string, confidence: number): OcrLine => ({
  text, confidence, x: 0, y: 0, width: 10, height: 10, slope: 0,
});

function fakeOcr(read: Record<Script, () => OcrLine[]>) {
  const used: Script[] = [];
  const ocr: OcrService = {
    modelIds: { latin: "latin-model", cyrillic: "cyrillic-model" },
    prepare: async () => {},
    recognize: async (_uri, script) => {
      used.push(script);
      return read[script]();
    },
  };
  return { ocr, used };
}

test("a clear Polish receipt needs only the Latin model", async () => {
  const { ocr, used } = fakeOcr({ latin: () => [line("SUMA PLN", 0.97)], cyrillic: () => [] });
  expect(await readPhoto(ocr, "x")).toMatchObject({ script: "latin", modelId: "latin-model" });
  expect(used).toEqual(["latin"]);
});

test("a Ukrainian receipt ends up with the Cyrillic model", async () => {
  const { ocr } = fakeOcr({
    latin: () => [line("CYMA", 0.8)],
    cyrillic: () => [line("СУМА 42,00 ГРН", 0.9)],
  });
  expect(await readPhoto(ocr, "x")).toMatchObject({ script: "cyrillic", modelId: "cyrillic-model" });
});

test("a badly lit Polish receipt stays Latin", async () => {
  const { ocr } = fakeOcr({
    latin: () => [line("SUMA PLN", 0.85)],
    cyrillic: () => [line("SUMA PLN", 0.9)],
  });
  expect(await readPhoto(ocr, "x")).toMatchObject({ script: "latin" });
});

test("without the Cyrillic model the Latin reading is kept", async () => {
  jest.spyOn(console, "warn").mockImplementation(() => {});
  const { ocr } = fakeOcr({
    latin: () => [line("CYMA", 0.8)],
    cyrillic: () => {
      throw new Error("offline");
    },
  });
  expect(await readPhoto(ocr, "x")).toMatchObject({ script: "latin" });
});
