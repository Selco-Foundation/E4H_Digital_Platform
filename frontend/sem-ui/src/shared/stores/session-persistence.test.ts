import { afterEach, describe, expect, it } from "vitest";
import {
  createSessionStorage,
  isSessionRemembered,
  REMEMBER_SESSION_KEY,
  setRememberSession,
} from "./session-persistence";

const storage = createSessionStorage<{ token: string }>()!;

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});

describe("session persistence", () => {
  it("treats a missing flag as remembered", () => {
    expect(isSessionRemembered()).toBe(true);
  });

  it("stores the flag only when the session is not remembered", () => {
    setRememberSession(false);
    expect(localStorage.getItem(REMEMBER_SESSION_KEY)).toBe("false");
    expect(isSessionRemembered()).toBe(false);

    setRememberSession(true);
    expect(localStorage.getItem(REMEMBER_SESSION_KEY)).toBeNull();
    expect(isSessionRemembered()).toBe(true);
  });

  it("writes a remembered session to localStorage and removes any sessionStorage copy", () => {
    sessionStorage.setItem("s", "stale");
    storage.setItem("s", { state: { token: "a" }, version: 0 });

    expect(localStorage.getItem("s")).toContain('"token":"a"');
    expect(sessionStorage.getItem("s")).toBeNull();
  });

  it("writes an unremembered session to sessionStorage and removes any localStorage copy", () => {
    setRememberSession(false);
    localStorage.setItem("s", "stale");
    storage.setItem("s", { state: { token: "b" }, version: 0 });

    expect(sessionStorage.getItem("s")).toContain('"token":"b"');
    expect(localStorage.getItem("s")).toBeNull();
  });

  it("reads from sessionStorage first, then localStorage", () => {
    localStorage.setItem("s", JSON.stringify({ state: { token: "local" }, version: 0 }));
    expect(storage.getItem("s")).toEqual({ state: { token: "local" }, version: 0 });

    sessionStorage.setItem("s", JSON.stringify({ state: { token: "tab" }, version: 0 }));
    expect(storage.getItem("s")).toEqual({ state: { token: "tab" }, version: 0 });
  });

  it("removes the session from both storages", () => {
    localStorage.setItem("s", "x");
    sessionStorage.setItem("s", "y");
    storage.removeItem("s");

    expect(localStorage.getItem("s")).toBeNull();
    expect(sessionStorage.getItem("s")).toBeNull();
  });
});
