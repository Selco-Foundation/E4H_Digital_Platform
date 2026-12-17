import { describe, expect, it } from "vitest";
import { toReviewFacility } from "./facility-mapping";

describe("toReviewFacility", () => {
  it("maps an activity facility to a worklist row", () => {
    expect(
      toReviewFacility({
        activityFacility: {
          id: "af1",
          facilityId: "f1",
          status: "SUBMITTED_BY_SUPERVISOR",
          staffVendorName: "Vendor A",
          canAct: true,
          additionalDetails: { rectificationSite: true },
          facility: { facility_name: "PHC One", boundary: { district: "D1", block: "B1" } },
        },
      }),
    ).toEqual({
      id: "af1",
      facilityId: "f1",
      facilityName: "PHC One",
      status: "SUBMITTED_BY_SUPERVISOR",
      block: "B1",
      district: "D1",
      assignedTo: "Vendor A",
      isRectificationSite: true,
      canAct: true,
    });
  });

  it("only lets the reviewer act when the backend says true", () => {
    const row = toReviewFacility({ activityFacility: { id: "af1" } });

    expect(row.canAct).toBe(false);
    expect(row.facilityName).toBe("");
    expect(row.status).toBe("");
    expect(row.isRectificationSite).toBe(false);
  });
});
