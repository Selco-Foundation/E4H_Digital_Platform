/**
 * MH2-10: sorts a failed `/user/password/_update` call into the cases the forced change screen
 * shows differently. Ported from micro-ui core `services/PasswordService.js` (toPasswordError).
 *
 * egov-user answers in one of two shapes:
 *   - tracer:  { Errors: [{ code, message, description }] }
 *   - legacy:  { error: { code, message, fields: [{ code, message }] } }
 */

export type PasswordUpdateErrorKind =
  /** The new password broke the backend rule (INVALID_PWD_LENGTH / INVALID_PWD_PATTERN). */
  | "policy"
  /** The current password was wrong: egov-user's PasswordMismatchException. */
  | "currentWrong"
  /** Anything else, including no response at all (offline, timeout). */
  | "other";

const POLICY_ERROR_CODES = ["INVALID_PWD_LENGTH", "INVALID_PWD_PATTERN"];

interface ErrorBody {
  Errors?: Array<{ code?: string; message?: string; description?: string }>;
  error?: { code?: string; message?: string; fields?: Array<{ code?: string; message?: string }> };
}

export function classifyPasswordUpdateError(error: unknown): PasswordUpdateErrorKind {
  const data = (error as { response?: { data?: ErrorBody } })?.response?.data;
  if (!data) {
    return "other";
  }

  const tracerError = Array.isArray(data.Errors) ? data.Errors[0] : undefined;
  const legacyError = (Array.isArray(data.error?.fields) ? data.error?.fields[0] : undefined) ?? data.error;
  const code = tracerError?.code ?? legacyError?.code ?? "";
  const message = tracerError?.message ?? tracerError?.description ?? legacyError?.message ?? "";

  if (POLICY_ERROR_CODES.includes(code)) {
    return "policy";
  }
  // egov-user throws PasswordMismatchException("Invalid username or password").
  if (code.includes("PasswordMismatch") || /invalid username or password/i.test(message)) {
    return "currentWrong";
  }
  return "other";
}
