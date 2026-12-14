import { describe, expect, it } from "vitest";
import { classifyPasswordUpdateError } from "./password-update-error";

const withBody = (data: unknown) => ({ response: { data } });

describe("classifyPasswordUpdateError", () => {
  it("treats a request with no response as other", () => {
    expect(classifyPasswordUpdateError(new Error("Network Error"))).toBe("other");
  });

  it.each(["INVALID_PWD_LENGTH", "INVALID_PWD_PATTERN"])("maps the tracer code %s to policy", (code) => {
    expect(classifyPasswordUpdateError(withBody({ Errors: [{ code, message: "x" }] }))).toBe("policy");
  });

  it("maps a legacy-shape policy code to policy", () => {
    expect(
      classifyPasswordUpdateError(withBody({ error: { fields: [{ code: "INVALID_PWD_PATTERN" }] } })),
    ).toBe("policy");
  });

  it("maps a password mismatch to currentWrong", () => {
    expect(
      classifyPasswordUpdateError(withBody({ Errors: [{ code: "org.egov.user.domain.exception.PasswordMismatchException" }] })),
    ).toBe("currentWrong");
    expect(
      classifyPasswordUpdateError(withBody({ error: { message: "Invalid username or password" } })),
    ).toBe("currentWrong");
  });

  it("maps anything else to other", () => {
    expect(classifyPasswordUpdateError(withBody({ Errors: [{ code: "SOMETHING", message: "boom" }] }))).toBe(
      "other",
    );
    expect(classifyPasswordUpdateError(withBody({}))).toBe("other");
  });
});
