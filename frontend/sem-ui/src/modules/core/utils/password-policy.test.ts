import { describe, expect, it } from "vitest";
import { getPasswordRuleChecks, isValidPassword } from "./password-policy";

describe("isValidPassword (MH2-01 rule)", () => {
  it.each(["abc123!", "Passw0rd#", "a1_bcdef", "1234567-", "aaaaaaaaaaaaa1!"])("accepts %s", (value) => {
    expect(isValidPassword(value)).toBe(true);
  });

  it.each([
    ["too short", "ab1!xy"],
    ["too long", "aaaaaaaaaaaaaa1!"],
    ["no digit", "abcdefg!"],
    ["no special character", "abcdefg1"],
    ["a space", "abc 123!"],
    ["a leading space", " abc123!"],
    ["a tab", "abc\t123!"],
    ["empty", ""],
  ])("rejects a password with %s", (_case, value) => {
    expect(isValidPassword(value)).toBe(false);
  });

  it("counts any non-alphanumeric character as special, not a fixed list", () => {
    expect(isValidPassword("abcdef1~")).toBe(true);
    expect(isValidPassword("abcdef1€")).toBe(true);
  });

  it("rejects non-strings", () => {
    expect(isValidPassword(undefined)).toBe(false);
    expect(isValidPassword(1234567)).toBe(false);
  });
});

describe("getPasswordRuleChecks", () => {
  const passed = (value: string) =>
    Object.fromEntries(getPasswordRuleChecks(value).map((rule) => [rule.key, rule.passed]));

  it("shows nothing as met before anything is typed", () => {
    expect(passed("")).toEqual({ length: false, digit: false, special: false, noSpaces: false });
  });

  it("marks each part independently", () => {
    expect(passed("abc1")).toEqual({ length: false, digit: true, special: false, noSpaces: true });
    expect(passed("abc def!")).toEqual({ length: true, digit: false, special: true, noSpaces: false });
    expect(passed("abc123!")).toEqual({ length: true, digit: true, special: true, noSpaces: true });
  });

  it("gives every rule a localization key and an English fallback", () => {
    for (const rule of getPasswordRuleChecks("x")) {
      expect(rule.labelKey).toMatch(/^CORE_FORCE_PWD_RULE_/);
      expect(rule.fallback).not.toBe("");
    }
  });
});
