import { ApiError, type ApiErrorCode } from "@/services/api/client";

const messages: Record<ApiErrorCode, string> = {
  email_taken: "This email already has an account. Log in instead?",
  password_weak: "This password is too weak. Check the list below.",
  login_wrong: "That email and password don't match.",
  refresh_invalid: "You were signed out. Please log in again.",
  not_authenticated: "You were signed out. Please log in again.",
  too_many_requests: "Too many tries. Please try again later.",
  offline: "I can't reach the server. Check your connection and try again.",
  unknown: "Something went wrong. Please try again.",
};

/** Why a request failed, in Pina's words. */
export function authMessage(error: unknown): string {
  if (!(error instanceof ApiError)) console.warn("Unexpected error while signing in.", error);
  if (error instanceof ApiError && error.code === "too_many_requests" && error.retryAfter) {
    return `Too many tries. Try again in ${waitingTime(error.retryAfter)}.`;
  }
  return messages[errorCode(error)];
}

/** 840 as "14 minutes". Rounded up, so trying again after it works. */
function waitingTime(seconds: number): string {
  if (seconds < 60) return count(seconds, "second");
  if (seconds <= 90 * 60) return count(Math.ceil(seconds / 60), "minute");
  return count(Math.ceil(seconds / 3600), "hour");
}

const count = (amount: number, unit: string) => `${amount} ${unit}${amount === 1 ? "" : "s"}`;

export function errorCode(error: unknown): ApiErrorCode {
  return error instanceof ApiError ? error.code : "unknown";
}
