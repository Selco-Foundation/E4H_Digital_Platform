import { searchCurrentUser, useAuthStore } from "@/shared";

/**
 * MH2-10: does the signed-in employee have to change their password before using the app?
 * Ported from micro-ui core `utilities/passwordChangeRequired.js`.
 *
 * MH2-01 contract: the login response carries no flag. The flag is the user's own `pwdExpiryDate`
 * from POST /user/_search ("dd-MM-yyyy HH:mm:ss", UTC). A date in the past means "change it now".
 * The backend sets it on admin create/reset and clears it after `/user/password/_update`.
 * There is no role list here on purpose: every web user follows the backend flag, and Field
 * Assist (mobile) simply does not implement it.
 *
 * How it runs:
 *  1. The employee layout route (routes.tsx) calls checkPasswordChangeRequired() before any
 *     signed-in page loads. It searches once per login.
 *  2. The answer is kept in sessionStorage (and memory), tied to this user AND this login (the end
 *     of the token), so a refresh does not search again. The login page also clears it on every
 *     login, because egov-user can return the same token again for a new login.
 *  3. If the search fails, the app opens normally (fails open) for the rest of this page load;
 *     the next page load tries again.
 */

// The egov-user field that carries the flag, and its format.
export const PASSWORD_EXPIRY_FIELD = "pwdExpiryDate";
const PASSWORD_EXPIRY_FORMAT = /^(\d{2})-(\d{2})-(\d{4})[ T](\d{2}):(\d{2}):(\d{2})$/;

/** sessionStorage key of the remembered answer: `{ sessionId, required }`. */
export const PASSWORD_CHANGE_CHECK_STORAGE_KEY = "sem-password-change-check";

/** Epoch milliseconds for a `pwdExpiryDate`, or null when it is missing or unreadable. */
export function parsePasswordExpiry(value: unknown): number | null {
  // Defensive: a plain epoch-millis number is also accepted, should the format ever change.
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value !== "string") {
    return null;
  }

  const match = value.trim().match(PASSWORD_EXPIRY_FORMAT);
  if (!match) {
    return null;
  }

  const [day, month, year, hours, minutes, seconds] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hours > 23 || minutes > 59 || seconds > 59) {
    return null;
  }
  return Date.UTC(year, month - 1, day, hours, minutes, seconds);
}

/** True only when the expiry date is readable and already in the past. */
export function isPasswordExpired(value: unknown, now: number = Date.now()): boolean {
  const expiresAt = parsePasswordExpiry(value);
  return expiresAt !== null && expiresAt < now;
}

/**
 * Identifies one login of one user, or null when nobody is signed in.
 * A new login gets a new token, so its answer is never taken from an earlier login. Only the end
 * of the token is kept: enough to tell logins apart without storing the token a second time.
 */
function getSessionId(): string | null {
  const { accessToken, user } = useAuthStore.getState();
  if (!accessToken || !user?.uuid) {
    return null;
  }
  return `${user.uuid}:${accessToken.slice(-12)}`;
}

interface StoredAnswer {
  sessionId: string;
  required: boolean;
}

// sessionStorage can throw (private mode, storage disabled). A failure here must never block the
// app, so every access is wrapped and the answer is also kept in memory for this page load.
let answerInMemory: StoredAnswer | null = null;

// Per page load, not stored: the search in flight (so parallel route loads share one request) and
// the login whose search failed (so the app opens instead of retrying on every navigation).
let pendingCheck: { sessionId: string; promise: Promise<boolean> } | null = null;
let failedSessionId: string | null = null;

function readStoredAnswer(sessionId: string): boolean | undefined {
  try {
    const raw = sessionStorage.getItem(PASSWORD_CHANGE_CHECK_STORAGE_KEY);
    const stored = raw ? (JSON.parse(raw) as Partial<StoredAnswer>) : null;
    if (stored?.sessionId === sessionId && typeof stored.required === "boolean") {
      return stored.required;
    }
  } catch {
    // Unreadable storage: fall back to the in-memory copy below.
  }
  return answerInMemory?.sessionId === sessionId ? answerInMemory.required : undefined;
}

function storeAnswer(sessionId: string, required: boolean): void {
  answerInMemory = { sessionId, required };
  try {
    sessionStorage.setItem(PASSWORD_CHANGE_CHECK_STORAGE_KEY, JSON.stringify(answerInMemory));
  } catch {
    // Storage blocked: the in-memory copy still covers this page load.
  }
}

/**
 * Resolves true when the signed-in user must change their password now. Never rejects.
 * Not signed in, or the search failed: false (the route's own auth check handles sign-in).
 */
export async function checkPasswordChangeRequired(): Promise<boolean> {
  const sessionId = getSessionId();
  if (!sessionId || failedSessionId === sessionId) {
    return false;
  }

  const known = readStoredAnswer(sessionId);
  if (known !== undefined) {
    return known;
  }

  if (pendingCheck?.sessionId === sessionId) {
    return pendingCheck.promise;
  }

  const { accessToken, user, employeeTenantId } = useAuthStore.getState();
  const tenantId = user?.tenantId ?? employeeTenantId ?? "";

  const promise = searchCurrentUser(user!.uuid!, tenantId, accessToken!, user)
    .then((profile) => {
      const required = isPasswordExpired(profile?.[PASSWORD_EXPIRY_FIELD]);
      storeAnswer(sessionId, required);
      return required;
    })
    .catch(() => {
      failedSessionId = sessionId;
      return false;
    })
    .finally(() => {
      if (pendingCheck?.sessionId === sessionId) {
        pendingCheck = null;
      }
    });

  pendingCheck = { sessionId, promise };
  return promise;
}

/**
 * Forgets every remembered answer. Called once the password has been changed, so a stale "must
 * change" can never send the user back to the screen; also used by tests.
 */
export function clearPasswordChangeCheck(): void {
  answerInMemory = null;
  pendingCheck = null;
  failedSessionId = null;
  try {
    sessionStorage.removeItem(PASSWORD_CHANGE_CHECK_STORAGE_KEY);
  } catch {
    // Nothing to clear when storage is blocked.
  }
}
