import { describe, expect, it } from "vitest";
import type { ReviewFacility } from "../types/activity-facility";
import {
  blocksOfDistricts,
  facilityStatusTone,
  FACILITY_STATUS_FILTER_CODES,
  isSelectableFacility,
  pruneBlocks,
  stateDistricts,
  toBoundaryQuery,
  toStatusQuery,
} from "./facility-filters";

const districts = [
  { code: "D1", parentCode: "S1" },
  { code: "D2", parentCode: "S1" },
  { code: "DX", parentCode: "S2" },
];
const blocks = [
  { code: "B1", parentCode: "D1" },
  { code: "B2", parentCode: "D1" },
  { code: "B3", parentCode: "D2" },
];

function facility(patch: Partial<ReviewFacility>): ReviewFacility {
  return { id: "af1", facilityName: "PHC", status: "SUBMITTED_BY_SUPERVISOR", isRectificationSite: false, canAct: true, ...patch };
}

describe("status filter", () => {
  it("offers installation-ui's eight statuses", () => {
    expect(FACILITY_STATUS_FILTER_CODES).toHaveLength(8);
    expect(FACILITY_STATUS_FILTER_CODES).toContain("PENDING_INSTALLATION");
  });

  it("searches pending installation as the two assigned statuses", () => {
    expect(toStatusQuery(["SCHEDULED", "PENDING_INSTALLATION"])).toEqual([
      "SCHEDULED",
      "ASSIGNED_TO_FIELD_SUPERVISOR",
      "ASSIGNED_TO_FIELD_STAFF",
    ]);
    expect(toStatusQuery([])).toEqual([]);
  });
});

describe("boundary filter", () => {
  it("lists only the plan state's districts", () => {
    expect(stateDistricts(districts, "S1").map((d) => d.code)).toEqual(["D1", "D2"]);
    expect(stateDistricts(districts, undefined)).toEqual([]);
    expect(stateDistricts(undefined, "S1")).toEqual([]);
  });

  it("lists blocks only under picked districts", () => {
    expect(blocksOfDistricts(blocks, [])).toEqual([]);
    expect(blocksOfDistricts(blocks, ["D1"]).map((b) => b.code)).toEqual(["B1", "B2"]);
  });

  it("drops picked blocks whose district is no longer picked", () => {
    expect(pruneBlocks(["B1", "B3"], blocks, ["D2"])).toEqual(["B3"]);
    expect(pruneBlocks(["B1"], blocks, [])).toEqual([]);
  });

  it("searches picked blocks, else every block of the picked districts, else no boundary", () => {
    expect(toBoundaryQuery(["D1"], ["B2"], blocks)).toEqual(["B2"]);
    expect(toBoundaryQuery(["D1", "D2"], [], blocks)).toEqual(["B1", "B2", "B3"]);
    expect(toBoundaryQuery([], [], blocks)).toBeUndefined();
  });
});

describe("isSelectableFacility", () => {
  it("allows only reports waiting for this reviewer", () => {
    expect(isSelectableFacility(facility({}))).toBe(true);
    expect(isSelectableFacility(facility({ canAct: false }))).toBe(false);
    expect(isSelectableFacility(facility({ status: "APPROVED_BY_QC_SPOC" }))).toBe(false);
  });
});

describe("facilityStatusTone", () => {
  it("colours statuses by what they mean", () => {
    expect(facilityStatusTone("SUBMITTED_BY_SUPERVISOR")).toBe("pending");
    expect(facilityStatusTone("APPROVED_BY_QC_SPOC")).toBe("approved");
    expect(facilityStatusTone("REJECTED_BY_QC_SPOC")).toBe("rejected");
    expect(facilityStatusTone("REJECTED_BY_FIELD_SUPERVISOR")).toBe("rejected");
    expect(facilityStatusTone("PENDING_APPROVAL_FLAGGED_FOR_QC")).toBe("flagged");
    expect(facilityStatusTone("SCHEDULED")).toBe("neutral");
  });
});
