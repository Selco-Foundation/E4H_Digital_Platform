import { describe, expect, it } from "vitest";
import { toAmcVisitListItem, toAmcVisitStatusQuery } from "./amc-visits";

describe("toAmcVisitStatusQuery", () => {
  it("widens Scheduled to visits waiting for their OTP and sent back, leaving the rest as picked", () => {
    expect(toAmcVisitStatusQuery(["SCHEDULED", "APPROVED"])).toEqual([
      "SCHEDULED",
      "PENDING_OTP_APPROVAL",
      "REJECTED",
      "APPROVED",
    ]);
  });
});

describe("toAmcVisitListItem", () => {
  it("reads the facility, its district and block, the first assignee and the status", () => {
    expect(
      toAmcVisitListItem({
        id: "v1",
        status: "PENDING_APPROVAL",
        facility: {
          facility_name: "PHC Hosur",
          additionalDetails: { boundary: { district: "KA_BLR", block: "KA_BLR_ANK" } },
        },
        assignments: [{ user: { name: "Ravi" } }, { user: { name: "Asha" } }],
      }),
    ).toEqual({
      id: "v1",
      facilityName: "PHC Hosur",
      district: "KA_BLR",
      block: "KA_BLR_ANK",
      assignedTo: "Ravi",
      status: "PENDING_APPROVAL",
    });
  });

  it("reads places stored as objects holding their code", () => {
    expect(
      toAmcVisitListItem({
        id: "v1",
        facility: { additionalDetails: { boundary: { district: { code: "KA_BLR" }, block: { code: null } } } },
      }),
    ).toMatchObject({ district: "KA_BLR", block: "" });
  });

  it("shows a missing name as a dash and leaves missing places and status empty", () => {
    expect(toAmcVisitListItem({ id: "v1", facility: null, assignments: [] })).toEqual({
      id: "v1",
      facilityName: "-",
      district: "",
      block: "",
      assignedTo: "-",
      status: "",
    });
  });
});
