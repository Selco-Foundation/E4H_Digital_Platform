/**
 * Pure helpers for employee "Login with mobile number & OTP".
 * Ported from micro-ui core/src/utilities/otpLogin.js (+ the parsing and error
 * mapping from core/src/services/OtpLoginService.js). Nothing here renders UI
 * or calls an API.
 */
import { getConfig } from "@/shared";

// The backend sends a 6-digit OTP and does not return its length in _send.
export const OTP_LENGTH = 6;

// Indian mobile number: exactly 10 digits, first digit 6-9.
const MOBILE_REGEX = /^[6-9]\d{9}$/;

// Enough room for "+91 98765-43210" while the user types.
export const MOBILE_INPUT_MAX_LENGTH = 16;

/**
 * Whether the Mobile number tab is shown. Visible by default; an environment
 * hides it by setting globalConfigs EMPLOYEE_OTP_LOGIN_ENABLED to false / "false".
 */
export function isOtpLoginEnabled(): boolean {
  const flag = getConfig("EMPLOYEE_OTP_LOGIN_ENABLED");
  return !(flag === false || String(flag).trim().toLowerCase() === "false");
}

/** Keeps only characters used in phone numbers (digits, +, -, spaces, brackets) and caps the length. */
export function sanitizeMobileInput(raw: string | null | undefined): string {
  return String(raw ?? "")
    .replace(/[^\d+\-\s()]/g, "")
    .slice(0, MOBILE_INPUT_MAX_LENGTH);
}

/**
 * Converts what the user typed into the 10-digit number sent to the backend.
 *   "+91 98765 43210" -> "9876543210", "09876543210" -> "9876543210"
 */
export function normalizeMobile(raw: string | null | undefined): string {
  let digits = String(raw ?? "").replace(/\D/g, "");

  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  return digits;
}

export function isValidMobile(raw: string | null | undefined): boolean {
  return MOBILE_REGEX.test(normalizeMobile(raw));
}

/** "9876543210" -> "******3210" */
export function maskMobile(raw: string | null | undefined): string {
  const digits = normalizeMobile(raw);
  if (digits.length <= 4) return digits;
  return `${"*".repeat(digits.length - 4)}${digits.slice(-4)}`;
}

export function isCompleteOtp(otp: string, length = OTP_LENGTH): boolean {
  return otp.length === length && /^\d+$/.test(otp);
}

/** A timer value from the backend, in seconds. 0 means "no timer". */
export function toTimerSeconds(value: unknown): number {
  return typeof value === "number" && value > 0 ? value : 0;
}

/** 105 -> "1:45", 9 -> "0:09" */
export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const minutes = Math.floor(safe / 60);
  const seconds = String(safe % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

/** Whole seconds left until `timestamp` (ms), never negative. */
export function secondsUntil(timestamp: number, now: number): number {
  return Math.max(0, Math.ceil((timestamp - now) / 1000));
}

export interface OtpLoginAccount {
  key: string;
  userName: string;
  name: string;
  tenantId: string;
  roleCodes: string[];
}

interface RawAccount {
  userName?: string;
  name?: string;
  tenantId?: string;
  roleCodes?: unknown;
}

/** Shapes the `accounts` array from _verify for the UI. Backend order is kept. */
export function normalizeAccounts(rawAccounts: unknown): OtpLoginAccount[] {
  return (Array.isArray(rawAccounts) ? (rawAccounts as RawAccount[]) : []).map((account) => ({
    key: `${account.tenantId}:${account.userName}`,
    userName: account.userName ?? "",
    name: account.name || "",
    tenantId: account.tenantId ?? "",
    roleCodes: Array.isArray(account.roleCodes) ? (account.roleCodes as string[]) : [],
  }));
}

/** Role codes this portal refuses to log in (globalConfigs INVALIDROLES). */
export function getInvalidRoles(): string[] {
  const roles = getConfig("INVALIDROLES");
  return Array.isArray(roles) ? roles : [];
}

/** Removes accounts holding any role in `invalidRoles`. */
export function filterPermittedAccounts(
  accounts: OtpLoginAccount[],
  invalidRoles: string[],
): OtpLoginAccount[] {
  if (invalidRoles.length === 0) return accounts;
  return accounts.filter((account) => !account.roleCodes.some((code) => invalidRoles.includes(code)));
}

/**
 * Readable fallback for an untranslated role code; words of 3 letters or fewer are acronyms.
 *   "AMC_REVIEWER" -> "AMC Reviewer", "EMPLOYEE" -> "Employee"
 */
export function formatRoleCode(code: string): string {
  return String(code || "")
    .split("_")
    .filter(Boolean)
    .map((word) =>
      word.length <= 3 ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join(" ");
}

/** (["A", "B", "C", "D"], 2) -> "A, B +2 more" */
export function summarizeRoles(labels: string[], max: number): string {
  if (labels.length === 0) return "";
  const shown = labels.slice(0, max).join(", ");
  const hidden = labels.length - max;
  return hidden > 0 ? `${shown} +${hidden} more` : shown;
}

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

/** Error carrying a localization key and an English fallback for the UI. */
export class OtpLoginError extends Error {
  readonly i18nKey: string;
  readonly fallback: string;
  /** The request never reached the server, so retrying is safe (the ticket was not used). */
  readonly isNetworkError: boolean;

  constructor(i18nKey: string, fallback: string, isNetworkError = false) {
    super(fallback);
    this.name = "OtpLoginError";
    this.i18nKey = i18nKey;
    this.fallback = fallback;
    this.isNetworkError = isNetworkError;
  }
}

interface ErrorResponseShape {
  response?: {
    status?: number;
    data?: {
      Errors?: Array<{ code?: string; message?: string }>;
      error_description?: string;
    };
  };
}

/**
 * Turns any failure (axios error, OAuth error, thrown Error) into an OtpLoginError.
 * The original axios error is deliberately dropped: its config holds the request
 * body, which for the token call contains the login ticket.
 */
export function toOtpLoginError(
  err: unknown,
  defaultKey: string,
  defaultFallback: string,
): OtpLoginError {
  if (err instanceof OtpLoginError) return err;

  const response = (err as ErrorResponseShape | null)?.response;

  if (!response) {
    return new OtpLoginError(
      "ERR_NETWORK_UNAVAILABLE",
      "Unable to reach the server. Check your connection and try again.",
      true,
    );
  }

  if ((response.status ?? 0) >= 500) {
    return new OtpLoginError(
      "ERR_SERVER_UNAVAILABLE",
      "The server is not responding right now. Please try again in a few minutes.",
    );
  }

  const digitError = response.data?.Errors?.[0];
  const backendMessage = digitError?.message || response.data?.error_description;

  return new OtpLoginError(digitError?.code || defaultKey, backendMessage || defaultFallback);
}

/* ------------------------------------------------------------------ */
/* Response parsing                                                    */
/* ------------------------------------------------------------------ */

export interface SendOtpResult {
  resendAfterSeconds: number;
  otpValiditySeconds: number;
}

export function parseSendResponse(data: unknown): SendOtpResult {
  const body = data as { resendAfterSeconds?: unknown; otpValiditySeconds?: unknown } | null;
  return {
    resendAfterSeconds: toTimerSeconds(body?.resendAfterSeconds),
    otpValiditySeconds: toTimerSeconds(body?.otpValiditySeconds),
  };
}

export interface VerifyOtpResult {
  loginTicket: string;
  ticketValiditySeconds: number;
  accounts: OtpLoginAccount[];
}

/** Checks the _verify response; accounts exclude roles this portal blocks. */
export function parseVerifyResponse(
  data: unknown,
  invalidRoles: string[] = getInvalidRoles(),
): VerifyOtpResult {
  const body = data as {
    loginTicket?: unknown;
    loginTicketValiditySeconds?: unknown;
    accounts?: unknown;
  } | null;

  const loginTicket = typeof body?.loginTicket === "string" ? body.loginTicket.trim() : "";
  if (!loginTicket) {
    throw new OtpLoginError(
      "ERR_OTP_LOGIN_FAILED",
      "Login could not be completed. Please request a new OTP.",
    );
  }

  const allAccounts = normalizeAccounts(body?.accounts);
  if (allAccounts.length === 0) {
    throw new OtpLoginError(
      "ERR_NO_EMPLOYEE_ACCOUNT",
      "No employee account is linked to this mobile number.",
    );
  }

  const accounts = filterPermittedAccounts(allAccounts, invalidRoles);
  if (accounts.length === 0) {
    throw new OtpLoginError(
      "ES_ERROR_USER_NOT_PERMITTED",
      "You are not permitted to log in to this application.",
    );
  }

  return {
    loginTicket,
    ticketValiditySeconds: toTimerSeconds(body?.loginTicketValiditySeconds),
    accounts,
  };
}
