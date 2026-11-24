import { useEffect, useState } from "react";
import { PasswordService } from "../services/PasswordService";

/**
 * MH2-10 - "must this user change their password before doing anything else?"
 *
 * The ONLY file that knows where the backend's flag lives. Per the MH2-01 frontend contract the
 * flag is NOT on the login/token response: it is the signed-in user's `pwdExpiryDate`, read from
 * egov-user's POST /user/_search. A date in the past means "prompt". vendor-registry sets it one day
 * in the past whenever an admin creates the user or sets their password. The frontend keeps no role
 * list of its own: the Field Assist mobile app simply ignores the field, which exempts field users.
 *
 * Same logic as micro-ui core `utilities/passwordChangeRequired.js` - a copy, because the two apps
 * are separate builds. If the flag name or its location changes, change both.
 *
 * How it runs:
 *  1. After login, the employee app calls usePasswordChangeCheck() (pages/employee/index.js). It
 *     searches once and shows a loader meanwhile, so no page is visible before the answer is known.
 *  2. The answer is kept in localStorage, tied to this user AND this login (the token), so a refresh
 *     or a new tab does not search again, while every new login always does.
 *  3. Logout clears localStorage (Digit.UserService.logout), so the answer never outlives the session.
 *
 * Fails open: if the search fails, or the date is missing or unreadable, the answer is "not
 * required". MH2-01 makes the prompt advisory, so a backend hiccup must never lock anyone out.
 */

// The egov-user field that carries the flag, and its format ("dd-MM-yyyy HH:mm:ss", UTC).
export const PASSWORD_EXPIRY_FIELD = "pwdExpiryDate";
const PASSWORD_EXPIRY_FORMAT = /^(\d{2})-(\d{2})-(\d{4})[ T](\d{2}):(\d{2}):(\d{2})$/;

// localStorage key, namespaced like the other "Employee.*" keys login.js writes.
const STORAGE_KEY = "Employee.passwordChangeRequired";

/** The forced change screen (route: ChangePassword/index.js -> `${path}/required`). */
export const getForcedPasswordChangePath = () => `/${window?.contextPath}/employee/user/change-password/required`;

const getLoginPath = () => `/${window?.contextPath}/employee/user/login`;

const normalisePath = (pathname) => (pathname || "").replace(/\/+$/, ""); // ignore a trailing slash

const isLoginPath = (pathname) => normalisePath(pathname).startsWith(getLoginPath());

/**
 * Epoch milliseconds for a `pwdExpiryDate`, or null when it is missing or unreadable.
 * The contract says "dd-MM-yyyy HH:mm:ss in UTC", so it is parsed as UTC explicitly: `new Date(...)`
 * would read it in the browser's time zone (5h30 off in India) or not at all.
 */
export const parsePasswordExpiry = (value) => {
  // Defensive: a plain epoch-millis number is also accepted, should the format ever change.
  if (typeof value === "number") return isFinite(value) ? value : null;
  if (typeof value !== "string") return null;

  const match = value.trim().match(PASSWORD_EXPIRY_FORMAT);
  if (!match) return null;

  const [day, month, year, hours, minutes, seconds] = match.slice(1).map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hours > 23 || minutes > 59 || seconds > 59) return null;
  return Date.UTC(year, month - 1, day, hours, minutes, seconds);
};

/** True only when the expiry date is readable and already in the past. */
export const isPasswordExpired = (value, now = Date.now()) => {
  const expiresAt = parsePasswordExpiry(value);
  return expiresAt !== null && expiresAt < now;
};

/**
 * Identifies one login of one user, or null when nobody is signed in.
 * A new login gets a new token, so its answer is never taken from an earlier login. Only the end
 * of the token is kept: enough to tell logins apart without storing the whole token a second time.
 */
const getSessionId = () => {
  const user = Digit.UserService.getUser();
  const uuid = user?.info?.uuid;
  if (!user?.access_token || !uuid) return null;
  return `${uuid}:${String(user.access_token).slice(-12)}`;
};

// localStorage can throw (private mode, storage disabled). A failure here must never break the
// app, so every access is wrapped, and the answer is also kept in memory for this page load:
// without that copy, blocked storage would leave the loader up forever.
let answerInMemory = null;

const readStoredAnswer = (sessionId) => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
    if (stored && stored.sessionId === sessionId && typeof stored.required === "boolean") return stored.required;
  } catch (e) {
    /* see above */
  }
  return answerInMemory && answerInMemory.sessionId === sessionId ? answerInMemory.required : undefined;
};

const storeAnswer = (sessionId, required) => {
  answerInMemory = { sessionId, required };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ sessionId, required }));
  } catch (e) {
    /* see above */
  }
};

// Per page load, not stored: the search in flight (so a remount never starts a second one) and the
// login whose search failed (so the app opens normally instead of waiting forever; the next page
// load tries again).
let pendingCheck = null;
let failedSessionId = null;

/** Searches the signed-in user once and stores the answer. Never rejects. */
const runPasswordChangeCheck = (sessionId) => {
  if (pendingCheck && pendingCheck.sessionId === sessionId) return pendingCheck.promise;

  const { info } = Digit.UserService.getUser();
  const promise = PasswordService.searchUserByUuid({ tenantId: info?.tenantId, uuid: info?.uuid })
    .then((user) => storeAnswer(sessionId, isPasswordExpired(user?.[PASSWORD_EXPIRY_FIELD])))
    .catch(() => {
      failedSessionId = sessionId;
    })
    .then(() => {
      if (pendingCheck && pendingCheck.sessionId === sessionId) pendingCheck = null;
    });

  pendingCheck = { sessionId, promise };
  return promise;
};

/**
 * True when the signed-in employee must change their password now.
 * Anything not known yet (not logged in, search not finished or failed) answers false.
 */
export const isPasswordChangeRequired = () => {
  const sessionId = getSessionId();
  return !!sessionId && readStoredAnswer(sessionId) === true;
};

/**
 * The route gate.
 * Returns the path to redirect to, or null to let the current route render.
 *
 * Allowed while the flag is set:
 *  - the forced change screen itself;
 *  - the login pages, so signing in again (or as someone else) still works.
 * Everything else - module pages, home, profile, typed URLs, Back - goes to the change screen.
 * That includes the `/no-top-bar/employee/...` routes: they render the same EmployeeApp, and the
 * change screen always lives on the normal `/employee/...` path.
 */
export const getPasswordChangeRedirect = (pathname = "") => {
  if (!isPasswordChangeRequired()) return null;

  const forcedPath = getForcedPasswordChangePath();
  if (normalisePath(pathname) === forcedPath || isLoginPath(pathname)) return null;

  return forcedPath;
};

/**
 * Hook for pages/employee/index.js. Runs the search once per login and returns:
 *  - `checking`: true while the answer is not known yet - show a loader instead of the page.
 *    The login pages are never held back, so signing in is not delayed.
 *  - `redirect`: what getPasswordChangeRedirect() says once the answer is known.
 * Call it with the other hooks, before any early return.
 */
export const usePasswordChangeCheck = (pathname = "") => {
  const sessionId = getSessionId();
  const isAnswerKnown = !sessionId || failedSessionId === sessionId || readStoredAnswer(sessionId) !== undefined;
  // Only used to re-render once the search has finished; the answer itself lives in localStorage.
  const [, setCheckCount] = useState(0);

  useEffect(() => {
    if (isAnswerKnown) return undefined;
    let isMounted = true;
    runPasswordChangeCheck(sessionId).then(() => {
      if (isMounted) setCheckCount((count) => count + 1);
    });
    return () => {
      isMounted = false;
    };
  }, [sessionId, isAnswerKnown]);

  if (!isAnswerKnown) return { checking: !isLoginPath(pathname), redirect: null };
  return { checking: false, redirect: getPasswordChangeRedirect(pathname) };
};
