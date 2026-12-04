import { describe, expect, it } from "vitest";
import {
  canRequestMobileChange,
  createMobileChangeSchema,
  mobileChangeErrorMessage,
  sanitizeNewMobileInput,
} from "./mobile-change-request";

const t = (key: string) => key;

function errorWithCode(code: string) {
  return { response: { data: { Errors: [{ code }] } } };
}

describe("canRequestMobileChange", () => {
  it("is true only for users holding the COMPLAINANT role", () => {
    expect(canRequestMobileChange({ roles: [{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }] })).toBe(true);
    expect(canRequestMobileChange({ roles: [{ code: "COMPLAINT_ASSESSOR" }] })).toBe(false);
    expect(canRequestMobileChange(null)).toBe(false);
  });
});

describe("sanitizeNewMobileInput", () => {
  it("keeps at most 10 digits", () => {
    expect(sanitizeNewMobileInput("98 765-43210 99")).toBe("9876543210");
  });
});

describe("createMobileChangeSchema", () => {
  const schema = createMobileChangeSchema(t, "9876543210");
  const messageFor = (value: string) =>
    schema.safeParse({ newMobileNumber: value }).error?.issues[0]?.message;

  it("accepts a valid, different 10-digit number", () => {
    expect(schema.safeParse({ newMobileNumber: "9123456789" }).success).toBe(true);
  });

  it("rejects empty, malformed and unchanged numbers", () => {
    expect(messageFor("")).toBe("Please enter the new mobile number");
    expect(messageFor("5123456789")).toBe("Enter a valid 10-digit mobile number starting with 6-9");
    expect(messageFor("98765")).toBe("Enter a valid 10-digit mobile number starting with 6-9");
    expect(messageFor("9876543210")).toBe(
      "New mobile number must be different from your registered mobile number",
    );
  });
});

describe("mobileChangeErrorMessage", () => {
  it("maps known backend codes to readable messages", () => {
    expect(mobileChangeErrorMessage(errorWithCode("MOBILE_CHANGE_REQUEST_ALREADY_PENDING"), t)).toBe(
      "You already have a mobile number change request pending with the CRM",
    );
  });

  it("falls back to a generic message for unknown codes and network errors", () => {
    expect(mobileChangeErrorMessage(errorWithCode("SOMETHING_NEW"), t)).toBe(
      "Something went wrong. Please try again",
    );
    expect(mobileChangeErrorMessage(new Error("Network Error"), t)).toBe(
      "Something went wrong. Please try again",
    );
  });
});
