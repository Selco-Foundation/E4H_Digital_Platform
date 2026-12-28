import { describe, expect, it } from "vitest";
import { toAmcConfigurationListItem } from "./amc-configurations";

describe("toAmcConfigurationListItem", () => {
  it("reads the facility, project, asset types, months, start date and status", () => {
    const start = new Date(2026, 0, 5).getTime();

    expect(
      toAmcConfigurationListItem({
        id: "c1",
        facility: { facility_id: "F-001", facility_name: "PHC Hosur" },
        project: { name: "KA Solar" },
        assetTypes: [{ code: "SOLAR_PANEL", name: "Solar Panel" }, { code: "BATTERY" }],
        durationMonths: 12,
        visitFrequencyMonths: 0,
        configurationStartDate: start,
        status: "ACTIVE",
      }),
    ).toEqual({
      id: "c1",
      facilityName: "PHC Hosur",
      facilityId: "F-001",
      projectName: "KA Solar",
      assetTypes: [{ name: "Solar Panel" }, { name: "BATTERY" }],
      durationMonths: "12",
      visitFrequencyMonths: "0",
      startDate: "05 January 2026",
      status: "ACTIVE",
    });
  });

  it("shows a missing value as a dash", () => {
    expect(toAmcConfigurationListItem({ id: "c1", facility: null, assetTypes: null })).toEqual({
      id: "c1",
      facilityName: "-",
      facilityId: "-",
      projectName: "-",
      assetTypes: [],
      durationMonths: "-",
      visitFrequencyMonths: "-",
      startDate: "-",
      status: "",
    });
  });
});
