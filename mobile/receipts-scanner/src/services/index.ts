import { createExecutorchOcr } from "./ocr/executorchOcr";
import { createRulesParser } from "./parsing/rulesParser";

export const ocrService = createExecutorchOcr();
export const receiptParser = createRulesParser();
