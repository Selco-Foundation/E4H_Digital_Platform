import { describe, expect, it } from "vitest";
import {
  changePasswordErrorMessage,
  DEFAULT_PASSWORD_PATTERN,
  toPasswordPattern,
  toRegExp,
} from "./password-validation";

const t = (key: string) => key;

describe("toRegExp", () => {
  it("keeps the flags of a /pattern/flags string", () => {
    const regex = toRegExp("/^[a-z]{2}$/i");
    expect(regex?.source).toBe("^[a-z]{2}$");
    expect(regex?.flags).toBe("i");
  });

  it("uses any other string as a plain pattern", () => {
    expect(toRegExp("^[0-9]+$")?.test("123")).toBe(true);
  });

  it("returns undefined for an invalid pattern or a non-string", () => {
    expect(toRegExp("/([a-z/")).toBeUndefined();
    expect(toRegExp(undefined)).toBeUndefined();
  });
});

describe("toPasswordPattern", () => {
  it("reads the password rule from the first row", () => {
    expect(toPasswordPattern([{ password: "/^x{3}$/" }]).test("xxx")).toBe(true);
  });

  it("falls back to micro-ui's default when MDMS has no usable rule", () => {
    expect(toPasswordPattern(undefined)).toBe(DEFAULT_PASSWORD_PATTERN);
    expect(toPasswordPattern([{ name: "/x/" }])).toBe(DEFAULT_PASSWORD_PATTERN);
  });

  it("default accepts 8-15 letters, digits and @#$% only", () => {
    expect(DEFAULT_PASSWORD_PATTERN.test("Abcd@123")).toBe(true);
    expect(DEFAULT_PASSWORD_PATTERN.test("Abc@123")).toBe(false);
    expect(DEFAULT_PASSWORD_PATTERN.test("Abcd-1234")).toBe(false);
    expect(DEFAULT_PASSWORD_PATTERN.test("A".repeat(16))).toBe(false);
  });
});

describe("changePasswordErrorMessage", () => {
  it("uses the backend's Errors[0].description", () => {
    const error = { response: { data: { Errors: [{ description: "Bad password" }] } } };
    expect(changePasswordErrorMessage(error, t)).toBe("Bad password");
  });

  it("falls back to the generic message", () => {
    expect(changePasswordErrorMessage(new Error("x"), t)).toBe("Failed to update password");
  });
});
