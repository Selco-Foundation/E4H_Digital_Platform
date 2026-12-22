import { describe, expect, it } from "vitest";
import { hasIrAccess, IR_REVIEWER_ROLE } from "./access";

describe("hasIrAccess", () => {
  it("allows the installation report reviewer", () => {
    expect(hasIrAccess([{ code: "EMPLOYEE" }, { code: IR_REVIEWER_ROLE }])).toBe(true);
  });

  it("refuses every other role, no roles, and missing codes", () => {
    expect(hasIrAccess([{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }])).toBe(false);
    expect(hasIrAccess([])).toBe(false);
    expect(hasIrAccess(undefined)).toBe(false);
    expect(hasIrAccess([{}])).toBe(false);
  });
});
