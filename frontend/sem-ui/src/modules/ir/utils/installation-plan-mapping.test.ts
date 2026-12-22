import { describe, expect, it } from "vitest";
import type { ActivityAssignment } from "../types/installation-plan";
import { assignedFacilitiesCount, toInstallationPlan, unassignedFacilitiesCount } from "./installation-plan-mapping";

const row: ActivityAssignment = {
  id: "assignment-1",
  fieldPlanId: "fp-raw",
  fieldPlan: { id: "fp-1", name: "IN-INS-2027-27", geographyDetails: { state: "KA" } },
  activityName: "Installation",
  activityId: "activity-1",
  activityCode: "INSTALLATION",
  startDate: new Date(2026, 10, 30).getTime(),
  endDate: new Date(2027, 1, 25).getTime(),
  additionalDetails: {
    countFieldPlanFacilities: 4,
    statusAgregation: [
      { status: "SUBMITTED_BY_SUPERVISOR", occurrences: 2 },
      { status: "APPROVED_BY_QC_SPOC", occurrences: 1 },
    ],
  },
};

describe("toInstallationPlan", () => {
  it("maps an activity assignment into a plan row", () => {
    expect(toInstallationPlan(row)).toEqual({
      id: "assignment-1",
      name: "IN-INS-2027-27",
      fieldPlanId: "fp-1",
      activityType: "Installation",
      activityId: "activity-1",
      activityCode: "INSTALLATION",
      facilitiesCount: 4,
      startDate: "11/30/2026",
      endDate: "02/25/2027",
      completionRate: 25,
      pendingReviewCount: 2,
      statusCounts: { SUBMITTED_BY_SUPERVISOR: 2, APPROVED_BY_QC_SPOC: 1 },
      stateBoundaryCode: "KA",
    });
  });

  it("counts reports waiting for QC from SUBMITTED_BY_SUPERVISOR only", () => {
    const plan = toInstallationPlan({
      ...row,
      additionalDetails: {
        countFieldPlanFacilities: 4,
        statusAgregation: [{ status: "SUBMITTED_BY_FIELD_STAFF", occurrences: 3 }],
      },
    });
    expect(plan.pendingReviewCount).toBe(0);
  });

  it("rounds the completion rate up and caps it at 100", () => {
    const withApproved = (approved: number, total: number) =>
      toInstallationPlan({
        ...row,
        additionalDetails: {
          countFieldPlanFacilities: total,
          statusAgregation: [{ status: "APPROVED_BY_QC_SPOC", occurrences: approved }],
        },
      }).completionRate;

    expect(withApproved(1, 3)).toBe(34);
    expect(withApproved(5, 4)).toBe(100);
    expect(withApproved(1, 0)).toBe(0);
  });

  it("falls back to the row's fieldPlanId and empty values when details are missing", () => {
    expect(toInstallationPlan({ id: "assignment-2", fieldPlanId: "fp-raw" })).toEqual(
      expect.objectContaining({
        name: "",
        fieldPlanId: "fp-raw",
        facilitiesCount: 0,
        startDate: "-",
        endDate: "-",
        completionRate: 0,
        pendingReviewCount: 0,
        statusCounts: {},
      }),
    );
  });
});

describe("facility assignment counts", () => {
  const counts = { SCHEDULED: 3, SUBMITTED_BY_SUPERVISOR: 2, APPROVED_BY_QC_SPOC: 4 };

  it("counts scheduled facilities as unassigned", () => {
    expect(unassignedFacilitiesCount(counts)).toBe(3);
    expect(unassignedFacilitiesCount({})).toBe(0);
  });

  it("counts every later status as assigned", () => {
    expect(assignedFacilitiesCount(counts)).toBe(6);
    expect(assignedFacilitiesCount({})).toBe(0);
  });
});
