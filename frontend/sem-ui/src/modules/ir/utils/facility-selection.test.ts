import { describe, expect, it } from "vitest";
import type { ReviewFacility } from "@/shared";
import { isSelectableFacility } from "./facility-selection";

function facility(patch: Partial<ReviewFacility>): ReviewFacility {
  return { id: "af1", facilityName: "PHC", status: "SUBMITTED_BY_SUPERVISOR", isRectificationSite: false, canAct: true, ...patch };
}

describe("isSelectableFacility", () => {
  it("allows only reports waiting for this reviewer", () => {
    expect(isSelectableFacility(facility({}))).toBe(true);
    expect(isSelectableFacility(facility({ canAct: false }))).toBe(false);
    expect(isSelectableFacility(facility({ status: "APPROVED_BY_QC_SPOC" }))).toBe(false);
  });
});
