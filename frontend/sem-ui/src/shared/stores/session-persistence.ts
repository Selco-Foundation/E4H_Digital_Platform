import { createJSONStorage, type StateStorage } from "zustand/middleware";

/** Set to "false" when the user logged in with "Remember me" unticked. Missing means remembered. */
export const REMEMBER_SESSION_KEY = "sem-remember-session";

export function isSessionRemembered(): boolean {
  return localStorage.getItem(REMEMBER_SESSION_KEY) !== "false";
}

/**
 * Records the login page's "Remember me" choice. Call it before writing the session, so the
 * session-scoped stores land in the right storage.
 */
export function setRememberSession(remember: boolean): void {
  if (remember) {
    localStorage.removeItem(REMEMBER_SESSION_KEY);
  } else {
    localStorage.setItem(REMEMBER_SESSION_KEY, "false");
  }
}

/**
 * Storage for stores that hold the signed-in session (auth, jurisdiction). A remembered session
 * goes to localStorage and survives closing the browser; otherwise it goes to sessionStorage and
 * ends with the tab. Each write removes the copy in the other storage, so a session never lives
 * in both.
 */
const sessionStateStorage: StateStorage = {
  getItem: (name) => sessionStorage.getItem(name) ?? localStorage.getItem(name),
  setItem: (name, value) => {
    const [target, other] = isSessionRemembered()
      ? [localStorage, sessionStorage]
      : [sessionStorage, localStorage];
    target.setItem(name, value);
    other.removeItem(name);
  },
  removeItem: (name) => {
    localStorage.removeItem(name);
    sessionStorage.removeItem(name);
  },
};

export function createSessionStorage<T>() {
  return createJSONStorage<T>(() => sessionStateStorage);
}
