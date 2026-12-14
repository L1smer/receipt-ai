import { Platform } from "react-native";

/**
 * Set EXPO_PUBLIC_API_URL in `.env.local` for another backend. By default it is the computer that
 * runs the app in development: the Android emulator reaches its localhost at 10.0.2.2.
 */
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ??
  (Platform.OS === "android" ? "http://10.0.2.2:8000" : "http://localhost:8000");

/**
 * Why the backend refuses a request: its `ErrorCode` (backend/src/backend/errors.py), sent as
 * `{"detail": "<code>"}`. The backend's tests/test_errors.py checks that this list matches.
 */
export const serverErrorCodes = [
  "email_taken",
  "password_weak",
  "login_wrong",
  "refresh_invalid",
  "not_authenticated",
  "too_many_requests",
] as const;

export type ServerErrorCode = (typeof serverErrorCodes)[number];

/** Plus the app's own: `offline` when the server was not reached, `unknown` for anything else. */
export type ApiErrorCode = ServerErrorCode | "offline" | "unknown";

const isServerErrorCode = (detail: unknown): detail is ServerErrorCode =>
  (serverErrorCodes as readonly unknown[]).includes(detail);

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly status = 0,
    /** Seconds to wait before trying again, when the server says so. */
    readonly retryAfter?: number,
  ) {
    super(`The backend answered ${code} (${status}).`);
    this.name = "ApiError";
  }
}

export type ApiRequest = {
  path: string;
  /** POST unless said otherwise. */
  method?: "POST" | "DELETE";
  /** JSON, or a form for the OAuth2 log in. */
  body?: object | URLSearchParams;
  accessToken?: string;
};

export type Api = <T>(request: ApiRequest) => Promise<T>;

/** A request to the backend. Throws ApiError, so callers handle one kind of failure. */
export function createApi(baseUrl = API_URL, fetchFn: typeof fetch = fetch): Api {
  return async <T>({ path, method = "POST", body, accessToken }: ApiRequest): Promise<T> => {
    const isForm = body instanceof URLSearchParams;
    const headers: Record<string, string> = {
      Accept: "application/json",
      "Content-Type": isForm ? "application/x-www-form-urlencoded" : "application/json",
    };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    let response: Response;
    try {
      response = await fetchFn(`${baseUrl}${path}`, {
        method,
        headers,
        body:
          method === "DELETE" ? undefined : isForm ? body.toString() : JSON.stringify(body ?? {}),
      });
    } catch {
      throw new ApiError("offline");
    }
    if (response.status === 204) return undefined as T;

    const json: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const detail = (json as { detail?: unknown } | null)?.detail;
      const retryAfter = Number(response.headers.get("Retry-After")) || undefined;
      throw new ApiError(isServerErrorCode(detail) ? detail : "unknown", response.status, retryAfter);
    }
    return json as T;
  };
}
