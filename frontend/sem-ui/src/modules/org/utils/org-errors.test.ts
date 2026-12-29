import { describe, expect, it } from "vitest";
import { isPasswordOutOfScope, orgSaveErrorText } from "./org-errors";

const t = ((key: string) => key) as never;
const apiError = (...errors: Array<{ code?: string; message?: string }>) => ({ response: { data: { Errors: errors } } });

describe("orgSaveErrorText", () => {
  it("uses our message for a known code, wherever it is in the list", () => {
    expect(orgSaveErrorText(t, apiError({ code: "OTHER", message: "x" }, { code: "ORG_NOT_ACTIVE", message: "raw" }))).toBe(
      "Users can't be added while the organisation is inactive or suspended.",
    );
  });

  it("falls back to the API's message, then to a general one", () => {
    expect(orgSaveErrorText(t, apiError({ code: "ORG_POC_PHONE_EXISTS", message: "Phone in use" }))).toBe("Phone in use");
    expect(orgSaveErrorText(t, new Error("network"))).toBe("Something went wrong. Please try again.");
  });
});

describe("isPasswordOutOfScope", () => {
  it("is true only for that code", () => {
    expect(isPasswordOutOfScope(apiError({ code: "PASSWORD_SET_OUT_OF_SCOPE" }))).toBe(true);
    expect(isPasswordOutOfScope(apiError({ code: "USER_MISMATCH" }))).toBe(false);
    expect(isPasswordOutOfScope(new Error("network"))).toBe(false);
  });
});
