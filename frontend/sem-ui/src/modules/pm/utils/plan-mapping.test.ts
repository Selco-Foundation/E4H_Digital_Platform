import { describe, expect, it } from "vitest";
import { planStatusLabel } from "./project-labels";
import { toAmcPlanItem, toAssessmentPlanItem, toFieldPlanDetail, toFieldPlanItem } from "./plan-mapping";
import { toProjectDetail } from "./project-mapping";

describe("plan mapping", () => {
  it("maps a field plan with the backend's activity names", () => {
    expect(
      toFieldPlanItem({
        id: "f1",
        name: "IN-INS-2026-64",
        status: "scheduled",
        startDate: new Date(2026, 10, 27).getTime(),
        endDate: new Date(2026, 11, 27).getTime(),
        activities: [{ code: "INS", name: "Installation" }, { code: "X" }],
      }),
    ).toEqual({
      id: "f1",
      name: "IN-INS-2026-64",
      activities: [{ name: "Installation" }],
      startDate: "27 November 2026",
      endDate: "27 December 2026",
      status: "SCHEDULED",
    });
  });

  it("labels every assessment plan Assessment and treats a missing status as draft", () => {
    const item = toAssessmentPlanItem({ id: "a1", healthFacilityCount: null });

    expect(item.activities).toEqual([{ name: "Assessment", labelKey: "PM_ACTIVITY_ASSESSMENT" }]);
    expect(item.status).toBe("DRAFT");
    expect(item.healthFacilitiesCount).toBe(0);
  });

  it("labels every AMC plan AMC and leaves a missing status empty", () => {
    const item = toAmcPlanItem({ id: "m1", name: "AMC-1" });

    expect(item.activities).toEqual([{ name: "AMC" }]);
    expect(item.status).toBe("");
    expect(item.startDate).toBe("-");
  });
});

describe("toFieldPlanDetail", () => {
  it("keeps the activity codes and the plan's area", () => {
    expect(
      toFieldPlanDetail({
        id: "f1",
        name: "Plan",
        activities: [{ code: "INS", name: "Installation" }, { name: "No code" }],
        geographyDetails: { state: "BR", districts: ["D1"], blocks: ["B1", "B2"] },
      }),
    ).toEqual({
      id: "f1",
      name: "Plan",
      activityCodes: ["INS"],
      stateCode: "BR",
      districtCodes: ["D1"],
      blockCodes: ["B1", "B2"],
    });
  });

  it("has an empty area when the plan has none", () => {
    expect(toFieldPlanDetail({ id: "f1", geographyDetails: null })).toMatchObject({
      name: "-",
      activityCodes: [],
      stateCode: undefined,
      districtCodes: [],
      blockCodes: [],
    });
  });
});

describe("planStatusLabel", () => {
  const t = (key: string) => (key === "AMC_STATUS_ACTIVE" ? "Active" : key);

  it("reads each plan kind's own status key, else shows the status in words", () => {
    expect(planStatusLabel(t, "amc", "ACTIVE")).toBe("Active");
    expect(planStatusLabel(t, "field", "IN_PROGRESS")).toBe("In Progress");
    expect(planStatusLabel(t, "assessment", "")).toBe("-");
  });
});

describe("toProjectDetail", () => {
  it("counts the geography and keeps the draft flag", () => {
    const detail = toProjectDetail({
      project: {
        id: "p1",
        name: "JUS-1",
        additionalDetails: {
          geographyDetails: { state: { code: "BR" }, districts: [{ code: "D1" }, { code: "D2" }], blocks: [{ code: "B1" }] },
          justificationCode: "J-1",
        },
      },
      status: null,
    });

    expect(detail).toMatchObject({
      stateCode: "BR",
      districtsCount: 2,
      blocksCount: 1,
      justificationCode: "J-1",
      status: "DRAFT",
      isDraft: true,
    });
  });

  it("is no longer a draft once the project has a status", () => {
    expect(toProjectDetail({ project: { id: "p1" }, status: "SCHEDULED" }).isDraft).toBe(false);
  });
});
