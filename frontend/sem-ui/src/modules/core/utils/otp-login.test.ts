import { afterEach, describe, expect, it } from "vitest";
import {
  OtpLoginError,
  filterPermittedAccounts,
  formatCountdown,
  formatRoleCode,
  getInvalidRoles,
  isCompleteOtp,
  isOtpLoginEnabled,
  isValidMobile,
  maskMobile,
  normalizeAccounts,
  normalizeMobile,
  parseSendResponse,
  parseVerifyResponse,
  sanitizeMobileInput,
  secondsUntil,
  summarizeRoles,
  toOtpLoginError,
  toTimerSeconds,
} from "./otp-login";

function stubConfig(values: Record<string, unknown>) {
  window.globalConfigs = { getConfig: (key: string) => values[key] as never };
}

afterEach(() => {
  window.globalConfigs = { getConfig: () => undefined };
});

describe("isOtpLoginEnabled", () => {
  it("is enabled when the flag is missing or true", () => {
    expect(isOtpLoginEnabled()).toBe(true);
    stubConfig({ EMPLOYEE_OTP_LOGIN_ENABLED: true });
    expect(isOtpLoginEnabled()).toBe(true);
  });

  it.each([false, "false", " FALSE "])("is disabled for %j", (flag) => {
    stubConfig({ EMPLOYEE_OTP_LOGIN_ENABLED: flag });
    expect(isOtpLoginEnabled()).toBe(false);
  });
});

describe("mobile number helpers", () => {
  it("sanitizeMobileInput drops letters and caps the length", () => {
    expect(sanitizeMobileInput("+91 98a765-43210")).toBe("+91 98765-43210");
    expect(sanitizeMobileInput("1".repeat(30))).toHaveLength(16);
    expect(sanitizeMobileInput(undefined)).toBe("");
  });

  it.each([
    ["+91 98765 43210", "9876543210"],
    ["919876543210", "9876543210"],
    ["09876543210", "9876543210"],
    ["98765-43210", "9876543210"],
    ["12345", "12345"],
  ])("normalizeMobile(%j) -> %j", (raw, expected) => {
    expect(normalizeMobile(raw)).toBe(expected);
  });

  it("isValidMobile accepts 10 digits starting 6-9 only", () => {
    expect(isValidMobile("+91 98765 43210")).toBe(true);
    expect(isValidMobile("6000000000")).toBe(true);
    expect(isValidMobile("5876543210")).toBe(false);
    expect(isValidMobile("987654321")).toBe(false);
    expect(isValidMobile("")).toBe(false);
  });

  it("maskMobile keeps only the last 4 digits", () => {
    expect(maskMobile("9876543210")).toBe("******3210");
    expect(maskMobile("123")).toBe("123");
  });
});

describe("OTP and timer helpers", () => {
  it("isCompleteOtp requires exactly 6 digits by default", () => {
    expect(isCompleteOtp("123456")).toBe(true);
    expect(isCompleteOtp("12345")).toBe(false);
    expect(isCompleteOtp("12345a")).toBe(false);
    expect(isCompleteOtp("1234", 4)).toBe(true);
  });

  it("toTimerSeconds keeps positive numbers only", () => {
    expect(toTimerSeconds(30)).toBe(30);
    expect(toTimerSeconds(0)).toBe(0);
    expect(toTimerSeconds(-5)).toBe(0);
    expect(toTimerSeconds("30")).toBe(0);
    expect(toTimerSeconds(undefined)).toBe(0);
  });

  it("formatCountdown renders m:ss", () => {
    expect(formatCountdown(105)).toBe("1:45");
    expect(formatCountdown(9)).toBe("0:09");
    expect(formatCountdown(-3)).toBe("0:00");
  });

  it("secondsUntil rounds up and never goes negative", () => {
    expect(secondsUntil(10_500, 10_000)).toBe(1);
    expect(secondsUntil(10_000, 20_000)).toBe(0);
  });
});

describe("account helpers", () => {
  const accounts = normalizeAccounts([
    { userName: "a1", name: "A", tenantId: "t.one", roleCodes: ["EMPLOYEE"] },
    { userName: "a2", tenantId: "t.two", roleCodes: ["CITIZEN", "EMPLOYEE"] },
  ]);

  it("normalizeAccounts shapes rows and builds a unique key", () => {
    expect(accounts).toEqual([
      { key: "t.one:a1", userName: "a1", name: "A", tenantId: "t.one", roleCodes: ["EMPLOYEE"] },
      {
        key: "t.two:a2",
        userName: "a2",
        name: "",
        tenantId: "t.two",
        roleCodes: ["CITIZEN", "EMPLOYEE"],
      },
    ]);
    expect(normalizeAccounts(null)).toEqual([]);
  });

  it("filterPermittedAccounts removes accounts holding an invalid role", () => {
    expect(filterPermittedAccounts(accounts, ["CITIZEN"]).map((a) => a.userName)).toEqual(["a1"]);
    expect(filterPermittedAccounts(accounts, [])).toBe(accounts);
  });

  it("getInvalidRoles reads INVALIDROLES and ignores non-arrays", () => {
    expect(getInvalidRoles()).toEqual([]);
    stubConfig({ INVALIDROLES: ["CITIZEN"] });
    expect(getInvalidRoles()).toEqual(["CITIZEN"]);
    stubConfig({ INVALIDROLES: "CITIZEN" });
    expect(getInvalidRoles()).toEqual([]);
  });

  it("formatRoleCode treats short words as acronyms", () => {
    expect(formatRoleCode("AMC_REVIEWER")).toBe("AMC Reviewer");
    expect(formatRoleCode("ORG_PLATFORM_ADMIN")).toBe("ORG Platform Admin");
    expect(formatRoleCode("EMPLOYEE")).toBe("Employee");
  });

  it("summarizeRoles shows the first labels then +N more", () => {
    expect(summarizeRoles(["A", "B", "C", "D"], 2)).toBe("A, B +2 more");
    expect(summarizeRoles(["A"], 2)).toBe("A");
    expect(summarizeRoles([], 2)).toBe("");
  });
});

describe("toOtpLoginError", () => {
  it("returns an OtpLoginError unchanged", () => {
    const error = new OtpLoginError("K", "F");
    expect(toOtpLoginError(error, "D", "d")).toBe(error);
  });

  it("marks a failure without a response as a network error", () => {
    const error = toOtpLoginError(new Error("Network Error"), "D", "d");
    expect(error.i18nKey).toBe("ERR_NETWORK_UNAVAILABLE");
    expect(error.isNetworkError).toBe(true);
  });

  it("maps 5xx to a server-unavailable error", () => {
    const error = toOtpLoginError({ response: { status: 503 } }, "D", "d");
    expect(error.i18nKey).toBe("ERR_SERVER_UNAVAILABLE");
    expect(error.isNetworkError).toBe(false);
  });

  it("prefers the DIGIT error code and message", () => {
    const error = toOtpLoginError(
      { response: { status: 400, data: { Errors: [{ code: "OTP_INVALID", message: "Bad OTP" }] } } },
      "D",
      "d",
    );
    expect(error.i18nKey).toBe("OTP_INVALID");
    expect(error.fallback).toBe("Bad OTP");
  });

  it("falls back to the OAuth error_description, then to the defaults", () => {
    const oauth = toOtpLoginError(
      { response: { status: 400, data: { error_description: "Ticket expired" } } },
      "D",
      "d",
    );
    expect(oauth.i18nKey).toBe("D");
    expect(oauth.fallback).toBe("Ticket expired");

    const bare = toOtpLoginError({ response: { status: 400, data: {} } }, "D", "d");
    expect(bare.i18nKey).toBe("D");
    expect(bare.fallback).toBe("d");
  });
});

describe("parseSendResponse", () => {
  it("reads both timers and defaults missing ones to 0", () => {
    expect(parseSendResponse({ resendAfterSeconds: 30, otpValiditySeconds: 300 })).toEqual({
      resendAfterSeconds: 30,
      otpValiditySeconds: 300,
    });
    expect(parseSendResponse(null)).toEqual({ resendAfterSeconds: 0, otpValiditySeconds: 0 });
  });
});

describe("parseVerifyResponse", () => {
  const account = { userName: "a1", name: "A", tenantId: "t1", roleCodes: ["EMPLOYEE"] };

  it("returns the trimmed ticket, its validity and the permitted accounts", () => {
    const result = parseVerifyResponse(
      {
        loginTicket: " ticket ",
        loginTicketValiditySeconds: 120,
        accounts: [account, { ...account, userName: "a2", roleCodes: ["CITIZEN"] }],
      },
      ["CITIZEN"],
    );
    expect(result.loginTicket).toBe("ticket");
    expect(result.ticketValiditySeconds).toBe(120);
    expect(result.accounts.map((a) => a.userName)).toEqual(["a1"]);
  });

  it.each([
    [{ accounts: [account] }, "ERR_OTP_LOGIN_FAILED"],
    [{ loginTicket: "ticket", accounts: [] }, "ERR_NO_EMPLOYEE_ACCOUNT"],
    [
      { loginTicket: "ticket", accounts: [{ ...account, roleCodes: ["CITIZEN"] }] },
      "ES_ERROR_USER_NOT_PERMITTED",
    ],
  ])("throws for %j", (data, key) => {
    expect(() => parseVerifyResponse(data, ["CITIZEN"])).toThrow(
      expect.objectContaining({ i18nKey: key }),
    );
  });
});
