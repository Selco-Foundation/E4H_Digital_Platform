import { describe, expect, it } from "vitest";
import type { ActivityFacilityRow } from "../../types/activity-facility";
import { buildAuditTrail, toFacilityReviewDetail } from "./facility-review-mapping";

const time = new Date(2026, 0, 5).getTime();

describe("buildAuditTrail", () => {
  it("lists each workflow step with its date and the reasons given, grouped by section", () => {
    const trail = buildAuditTrail(
      [
        { id: "p2", state: { state: "REJECTED" }, auditDetails: { lastModifiedTime: time } },
        { id: "p1", state: { state: "SUBMITTED_BY_SUPERVISOR" }, auditDetails: { lastModifiedTime: time } },
      ],
      [
        {
          processInstanceId: "p2",
          comments: [
            {
              assetType: "panel",
              commentMessage: JSON.stringify({ reason: "Blurry", comment: "Retake", sectionLabel: "Panel Summary" }),
            },
            { assetType: "PANEL", commentMessage: JSON.stringify({ reason: "Wrong count" }) },
            { assetType: "BATTERY", commentMessage: "Plain text reason" },
          ],
        },
      ],
    );

    expect(trail).toEqual([
      {
        id: "p2",
        status: "REJECTED",
        date: "05/01/2026",
        sections: [
          {
            section: "PANEL",
            sectionLabel: "Panel Summary",
            reasons: [{ reason: "Blurry", comment: "Retake" }, { reason: "Wrong count", comment: undefined }],
          },
          { section: "BATTERY", reasons: [{ reason: "Plain text reason" }] },
        ],
      },
      { id: "p1", status: "SUBMITTED_BY_SUPERVISOR", date: "05/01/2026", sections: [] },
    ]);
  });

  it("is empty without a workflow", () => {
    expect(buildAuditTrail(undefined, undefined)).toEqual([]);
  });
});

describe("toFacilityReviewDetail", () => {
  const row: ActivityFacilityRow = {
    activityFacility: {
      id: "af1",
      status: "SUBMITTED_BY_SUPERVISOR",
      canAct: true,
      additionalDetails: {
        systemType: "OFF_GRID",
        solarSolutionDesignType: "CUSTOM",
        customSolarSolutionDesignType: "Hybrid design",
        totalSystemCapacity: 5,
      },
      facility: { facility_name: "PHC One", facility_type: "PHC", boundary: { district: "D1", block: "B1" } },
      fieldPlan: { name: "Plan A", project: { name: "Project X" } },
    },
    workflow: [{ id: "p1", action: "SUBMIT_REPORT_A", documents: [{ documentType: "PANEL-IMAGE", fileStoreId: "f1" }] }],
  };

  it("maps the facts the info card shows, taking the typed value for a CUSTOM pick", () => {
    const detail = toFacilityReviewDetail(row);

    expect(detail.facility).toEqual({
      id: "af1",
      facilityName: "PHC One",
      projectName: "Project X",
      fieldPlanName: "Plan A",
      facilityType: "PHC",
      status: "SUBMITTED_BY_SUPERVISOR",
      canAct: true,
      district: "D1",
      block: "B1",
      systemType: "OFF_GRID",
      solarSolutionDesignType: "Hybrid design",
      totalSystemCapacity: "5",
      isRectificationSite: false,
    });
  });

  it("keeps the latest step's action and documents", () => {
    const detail = toFacilityReviewDetail(row);

    expect(detail.latestAction).toBe("SUBMIT_REPORT_A");
    expect(detail.workflowDocuments).toEqual([{ documentType: "PANEL-IMAGE", fileStoreId: "f1" }]);
  });

  it("can't act unless the backend says so", () => {
    const detail = toFacilityReviewDetail({ activityFacility: { id: "af2" } });

    expect(detail.facility.canAct).toBe(false);
    expect(detail.workflowDocuments).toEqual([]);
  });
});
