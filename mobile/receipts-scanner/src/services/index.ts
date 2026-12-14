import { createAuthApi } from "./api/authApi";
import { createApi } from "./api/client";
import { createSyncApi } from "./api/syncApi";
import { createExecutorchOcr } from "./ocr/executorchOcr";
import { createRulesParser } from "./parsing/rulesParser";
import { secureStorage } from "./session/secureStorage";
import { createSession } from "./session/session";

export const ocrService = createExecutorchOcr();
export const receiptParser = createRulesParser();

const api = createApi();
export const authApi = createAuthApi(api);
export const syncApi = createSyncApi(api);
export const session = createSession(authApi, secureStorage);
