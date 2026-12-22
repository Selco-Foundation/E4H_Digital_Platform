import { describe, expect, it } from "vitest";
import {
  changePasswordErrorMessage,
  DEFAULT_MOBILE_NUMBER_PATTERN,
  DEFAULT_NAME_PATTERN,
  isProfileEmailValid,
  isProfileNameValidOnSave,
  isProfileNameValidWhileTyping,
  toProfileValidationConfig,
  DEFAULT_PASSWORD_PATTERN,
  toPasswordPattern,
  toRegExp,
} from "./profile-validation";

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

describe("toProfileValidationConfig", () => {
  it("reads each rule from MDMS and keeps micro-ui's default for a missing one", () => {
    const config = toProfileValidationConfig([{ mobileNumber: "^1{10}$" }]);
    expect(config.mobileNumber.test("1111111111")).toBe(true);
    expect(config.name).toBe(DEFAULT_NAME_PATTERN);
  });
});

describe("micro-ui's default rules", () => {
  it("name rejects the special characters micro-ui lists", () => {
    expect(DEFAULT_NAME_PATTERN.test("Jane O Doe")).toBe(true);
    expect(DEFAULT_NAME_PATTERN.test("Jane@Doe")).toBe(false);
    expect(DEFAULT_NAME_PATTERN.test("Jane: Doe")).toBe(false);
  });

  it("mobile number is exactly 10 digits", () => {
    expect(DEFAULT_MOBILE_NUMBER_PATTERN.test("9876543210")).toBe(true);
    expect(DEFAULT_MOBILE_NUMBER_PATTERN.test("98765")).toBe(false);
  });
});

describe("isProfileNameValidWhileTyping", () => {
  it("allows letters and spaces, 1 to 50 characters", () => {
    expect(isProfileNameValidWhileTyping("Jane Doe")).toBe(true);
    expect(isProfileNameValidWhileTyping("")).toBe(false);
    expect(isProfileNameValidWhileTyping("Jane1")).toBe(false);
    expect(isProfileNameValidWhileTyping("J".repeat(51))).toBe(false);
  });
});

describe("isProfileNameValidOnSave", () => {
  it("checks the MDMS rule, non-empty and at most 50 characters", () => {
    expect(isProfileNameValidOnSave("Jane Doe", DEFAULT_NAME_PATTERN)).toBe(true);
    expect(isProfileNameValidOnSave("Jane1", DEFAULT_NAME_PATTERN)).toBe(true);
    expect(isProfileNameValidOnSave("", DEFAULT_NAME_PATTERN)).toBe(false);
    expect(isProfileNameValidOnSave("J".repeat(51), DEFAULT_NAME_PATTERN)).toBe(false);
    expect(isProfileNameValidOnSave("Jane@", DEFAULT_NAME_PATTERN)).toBe(false);
  });
});

describe("isProfileEmailValid", () => {
  it("accepts empty or anything with @ and .", () => {
    expect(isProfileEmailValid("")).toBe(true);
    expect(isProfileEmailValid("a@b.c")).toBe(true);
    expect(isProfileEmailValid("a@b")).toBe(false);
    expect(isProfileEmailValid("a.b")).toBe(false);
  });
});
