import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, searchCurrentUser: vi.fn() };
});

import { searchCurrentUser, useAuthStore } from "@/shared";
import {
  checkPasswordChangeRequired,
  clearPasswordChangeCheck,
  isPasswordExpired,
  parsePasswordExpiry,
  PASSWORD_CHANGE_CHECK_STORAGE_KEY,
} from "./password-change-required";

const NOW = Date.UTC(2026, 11, 14, 10, 0, 0);
const PAST = "01-12-2026 08:00:00";
const FUTURE = "01-03-2027 08:00:00";

function signIn(token = "access-token-aaaaaaaaaaaa") {
  useAuthStore.setState({
    accessToken: token,
    user: { uuid: "u1", userName: "jdoe", tenantId: "in.t1" },
    employeeTenantId: "in.t1",
    isAuthenticated: true,
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.mocked(searchCurrentUser).mockReset();
  clearPasswordChangeCheck();
  signIn();
});

afterEach(() => {
  vi.useRealTimers();
  useAuthStore.setState({ accessToken: null, user: null, employeeTenantId: null, isAuthenticated: false });
});

describe("parsePasswordExpiry", () => {
  it("reads dd-MM-yyyy HH:mm:ss as UTC", () => {
    expect(parsePasswordExpiry("14-12-2026 10:00:00")).toBe(NOW);
  });

  it("accepts epoch millis", () => {
    expect(parsePasswordExpiry(NOW)).toBe(NOW);
  });

  it.each([null, undefined, "", "2026-12-14 10:00:00", "32-01-2026 00:00:00", "01-13-2026 00:00:00", {}])(
    "returns null for %s",
    (value) => {
      expect(parsePasswordExpiry(value)).toBeNull();
    },
  );
});

describe("isPasswordExpired", () => {
  it("is true only for a readable date in the past", () => {
    expect(isPasswordExpired(PAST)).toBe(true);
    expect(isPasswordExpired(FUTURE)).toBe(false);
    expect(isPasswordExpired(null)).toBe(false);
    expect(isPasswordExpired("garbage")).toBe(false);
  });
});

describe("checkPasswordChangeRequired", () => {
  it("answers false without a search when nobody is signed in", async () => {
    useAuthStore.setState({ accessToken: null, user: null, isAuthenticated: false });

    await expect(checkPasswordChangeRequired()).resolves.toBe(false);
    expect(searchCurrentUser).not.toHaveBeenCalled();
  });

  it("searches the signed-in user and answers true for a past pwdExpiryDate", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", pwdExpiryDate: PAST });

    await expect(checkPasswordChangeRequired()).resolves.toBe(true);
    expect(searchCurrentUser).toHaveBeenCalledWith(
      "u1",
      "in.t1",
      "access-token-aaaaaaaaaaaa",
      expect.objectContaining({ uuid: "u1" }),
    );
  });

  it("answers false for a future or missing pwdExpiryDate", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", pwdExpiryDate: FUTURE });
    await expect(checkPasswordChangeRequired()).resolves.toBe(false);

    clearPasswordChangeCheck();
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1" });
    await expect(checkPasswordChangeRequired()).resolves.toBe(false);
  });

  it("searches once per login and remembers the answer in sessionStorage", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", pwdExpiryDate: PAST });

    await Promise.all([checkPasswordChangeRequired(), checkPasswordChangeRequired()]);
    await checkPasswordChangeRequired();

    expect(searchCurrentUser).toHaveBeenCalledTimes(1);
    expect(JSON.parse(sessionStorage.getItem(PASSWORD_CHANGE_CHECK_STORAGE_KEY)!)).toEqual({
      sessionId: "u1:aaaaaaaaaaaa",
      required: true,
    });
  });

  it("searches again after a new login", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", pwdExpiryDate: PAST });
    await checkPasswordChangeRequired();

    signIn("access-token-bbbbbbbbbbbb");
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", pwdExpiryDate: FUTURE });

    await expect(checkPasswordChangeRequired()).resolves.toBe(false);
    expect(searchCurrentUser).toHaveBeenCalledTimes(2);
  });

  it("fails open when the search fails, and does not retry on every navigation", async () => {
    vi.mocked(searchCurrentUser).mockRejectedValue(new Error("down"));

    await expect(checkPasswordChangeRequired()).resolves.toBe(false);
    await expect(checkPasswordChangeRequired()).resolves.toBe(false);
    expect(searchCurrentUser).toHaveBeenCalledTimes(1);
  });

  it("forgets the answer after clearPasswordChangeCheck", async () => {
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", pwdExpiryDate: PAST });
    await checkPasswordChangeRequired();

    clearPasswordChangeCheck();

    expect(sessionStorage.getItem(PASSWORD_CHANGE_CHECK_STORAGE_KEY)).toBeNull();
    vi.mocked(searchCurrentUser).mockResolvedValue({ uuid: "u1", pwdExpiryDate: FUTURE });
    await expect(checkPasswordChangeRequired()).resolves.toBe(false);
  });
});
