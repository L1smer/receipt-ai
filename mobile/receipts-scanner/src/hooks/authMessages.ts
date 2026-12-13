import { ApiError, type ApiErrorCode } from "@/services/api/client";

const messages: Record<ApiErrorCode, string> = {
  email_taken: "This email already has an account. Log in instead?",
  signup_busy: "A code is already on its way to this email. Try again in a moment.",
  email_unavailable: "I couldn't send the email just now. Please try again in a minute.",
  code_wrong: "That code doesn't match. Check the email and try again.",
  code_expired: "This code has expired. Ask me for a new one below.",
  code_locked: "Too many tries with this code. Ask me for a new one below.",
  signup_expired: "This sign-up took too long and expired. Please start again.",
  password_weak: "This password is too weak. Check the list below.",
  login_wrong: "That email and password don't match.",
  refresh_invalid: "You were signed out. Please log in again.",
  not_authenticated: "You were signed out. Please log in again.",
  offline: "I can't reach the server. Check your connection and try again.",
  unknown: "Something went wrong. Please try again.",
};

/** Why a request failed, in Pina's words. */
export function authMessage(error: unknown): string {
  if (!(error instanceof ApiError)) console.warn("Unexpected error while signing in.", error);
  return messages[errorCode(error)];
}

export function errorCode(error: unknown): ApiErrorCode {
  return error instanceof ApiError ? error.code : "unknown";
}
