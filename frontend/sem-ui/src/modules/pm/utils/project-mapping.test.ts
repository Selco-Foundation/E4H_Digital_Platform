import { describe, expect, it } from "vitest";
import { formatEpochDdMonthYyyy } from "./date-format";
import { projectStateLabel, projectStatusLabel } from "./project-labels";
import { humanizeStatus, toProjectListItem } from "./project-mapping";

describe("formatEpochDdMonthYyyy", () => {
  it("formats as a padded day, the month's name and the year", () => {
    expect(formatEpochDdMonthYyyy(new Date(2026, 0, 5).getTime())).toBe("05 January 2026");
  });

  it("shows a dash when there is no date", () => {
    expect(formatEpochDdMonthYyyy(undefined)).toBe("-");
    expect(formatEpochDdMonthYyyy(0)).toBe("-");
  });
});

describe("toProjectListItem", () => {
  it("maps a search row to the list's fields", () => {
    const item = toProjectListItem({
      project: {
        id: "p1",
        name: "KA-2026-01",
        projectType: "Solar",
        startDate: new Date(2026, 1, 1).getTime(),
        endDate: new Date(2026, 11, 31).getTime(),
        additionalDetails: { geographyDetails: { state: { code: "KA" } }, hlsCount: 12 },
      },
      status: "scheduled",
    });

    expect(item).toEqual({
      id: "p1",
      name: "KA-2026-01",
      stateCode: "KA",
      projectType: "Solar",
      startDate: "01 February 2026",
      endDate: "31 December 2026",
      status: "SCHEDULED",
      healthFacilitiesCount: 12,
    });
  });

  it("treats a project without a status as a draft and fills the gaps", () => {
    const item = toProjectListItem({ project: { id: "p2" }, status: null });

    expect(item.status).toBe("DRAFT");
    expect(item.name).toBe("-");
    expect(item.projectType).toBe("-");
    expect(item.stateCode).toBeUndefined();
    expect(item.healthFacilitiesCount).toBe(0);
    expect(item.startDate).toBe("-");
  });
});

describe("project labels", () => {
  const t = (key: string) => (key === "PM_PROJECT_STATUS_DRAFT" ? "Draft" : key === "Boundary_KA" ? "Karnataka" : key);

  it("translates the state from its Boundary_ key, else shows the code", () => {
    expect(projectStateLabel(t, "KA")).toBe("Karnataka");
    expect(projectStateLabel(t, "MH")).toBe("MH");
    expect(projectStateLabel(t, undefined)).toBe("-");
  });

  it("translates the status, else shows it in words", () => {
    expect(projectStatusLabel(t, "DRAFT")).toBe("Draft");
    expect(projectStatusLabel(t, "ASSIGNED_TO_FIELD_STAFF")).toBe("Assigned To Field Staff");
  });

  it("humanizes an upper-case status", () => {
    expect(humanizeStatus("IN_PROGRESS")).toBe("In Progress");
  });
});
