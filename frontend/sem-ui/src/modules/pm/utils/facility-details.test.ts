import { describe, expect, it } from "vitest";
import type { FacilityAssetItem } from "../types/facility-details";
import {
  filterFacilityAssets,
  hasAssetFilters,
  toAssetTypeOptions,
  toFacilityActivityItem,
  toFacilityAmcItem,
  toFacilityAssetItem,
  toFacilityDetail,
  toFacilityDetailsTab,
  toMasterOptions,
} from "./facility-details";

const JAN_5_2026 = new Date(2026, 0, 5).getTime();
const MAR_9_2026 = new Date(2026, 2, 9).getTime();

describe("toFacilityDetailsTab", () => {
  it("keeps a known tab and opens on Activity otherwise", () => {
    expect(toFacilityDetailsTab("amc")).toBe("amc");
    expect(toFacilityDetailsTab("asset")).toBe("asset");
    expect(toFacilityDetailsTab("other")).toBe("activity");
    expect(toFacilityDetailsTab(undefined)).toBe("activity");
  });
});

describe("toMasterOptions / toAssetTypeOptions", () => {
  it("drops rows without a code and names a row without a name by its code", () => {
    expect(toMasterOptions([{ code: "PHC", name: "Primary Health Centre" }, { code: "CHC" }, { name: "x" }, null])).toEqual([
      { code: "PHC", name: "Primary Health Centre" },
      { code: "CHC", name: "CHC" },
    ]);
  });

  it("reads the asset types from the schema record", () => {
    expect(toAssetTypeOptions([{ AssetType: [{ code: "PANEL", name: "Solar Panel" }] }])).toEqual([
      { code: "PANEL", name: "Solar Panel" },
    ]);
    expect(toAssetTypeOptions(undefined)).toEqual([]);
  });
});

describe("toFacilityDetail", () => {
  const masters = {
    categories: [{ code: "HEALTH", name: "Health" }],
    types: [{ code: "PHC", name: "Primary Health Centre" }],
    solarDesigns: [],
  };

  it("reads the facts and names the codes from the masters, keeping a code the masters lack", () => {
    expect(
      toFacilityDetail(
        {
          facility_id: "FAC/2026/1",
          facility_name: "PHC Hosur",
          facility_category: "HEALTH",
          facility_type: "PHC",
          facility_details: { solar_solution_design_type: "GRID_TIED" },
          facility_poc_name: "Ravi",
          facility_poc_phone: "9999999999",
          hfr_id: "HFR1",
          address: { latitude: 12.9, longitude: 0 },
          boundary: { state: "KA", district: "KA_BLR", block: "KA_BLR_ANK" },
        },
        masters,
      ),
    ).toEqual({
      id: "FAC/2026/1",
      facilityName: "PHC Hosur",
      categoryCode: "HEALTH",
      categoryName: "Health",
      typeName: "Primary Health Centre",
      solarDesignName: "GRID_TIED",
      pocName: "Ravi",
      pocUsername: "-",
      pocPhone: "9999999999",
      pocEmail: "-",
      hfrId: "HFR1",
      ninId: "-",
      latitude: "12.9",
      longitude: "0",
      state: "KA",
      district: "KA_BLR",
      block: "KA_BLR_ANK",
    });
  });
});

describe("toFacilityActivityItem", () => {
  it("reads an installation, its plan and project, ending when it completed", () => {
    expect(
      toFacilityActivityItem({
        id: "af1",
        activityType: "INSTALLATION",
        activatedAt: JAN_5_2026,
        completedAt: MAR_9_2026,
        additionalDetails: { rectificationSite: true },
        fieldPlan: { id: "fp1", name: "Plan One", endDate: JAN_5_2026, project: { id: "p1", name: "Project One" } },
      }),
    ).toEqual({
      id: "af1",
      activityType: "INSTALLATION",
      isAssessment: false,
      isRectificationSite: true,
      projectId: "p1",
      projectName: "Project One",
      fieldPlanId: "fp1",
      fieldPlanName: "Plan One",
      startDate: "05 January 2026",
      endDate: "09 March 2026",
    });
  });

  it("ends an assessment on its plan's end date, and shows a dash while there's no date", () => {
    const item = toFacilityActivityItem({
      id: "af2",
      activityType: "assessment",
      completedAt: 0,
      fieldPlan: { endDate: MAR_9_2026 },
    });
    expect(item).toMatchObject({ isAssessment: true, startDate: "-", endDate: "09 March 2026", projectName: "-" });
  });
});

describe("toFacilityAssetItem", () => {
  it("reads a battery's specs with its voltage", () => {
    expect(
      toFacilityAssetItem({
        assetId: "a1",
        assetTypeID: "BATTERY",
        serialNumber: "B-1",
        warrantyStartDate: JAN_5_2026,
        isOperational: true,
        brandID: "Exide",
        modelNumber: "M1",
        assetDetails: { batteryCapacity: 150, capacityUnit: "Ah", batteryVoltage: 12, voltageUnit: "V" },
      }),
    ).toEqual({
      assetId: "a1",
      assetType: "BATTERY",
      serialNumber: "B-1",
      installationDate: "05 January 2026",
      isOperational: true,
      brand: "Exide",
      modelNumber: "M1",
      capacity: "150 Ah",
      voltage: "12 V",
    });
  });

  it("gives other asset types no voltage and shows missing values as dashes", () => {
    expect(toFacilityAssetItem({ assetTypeID: "PANEL", assetDetails: { batteryVoltage: 12 } })).toMatchObject({
      serialNumber: "-",
      installationDate: "-",
      isOperational: false,
      brand: "-",
      capacity: "-",
      voltage: "",
    });
  });
});

describe("filterFacilityAssets", () => {
  const asset = (assetType: string, serialNumber: string, isOperational: boolean) =>
    ({ assetType, serialNumber, isOperational }) as FacilityAssetItem;
  const assets = [asset("PANEL", "P-1", true), asset("BATTERY", "B-1", false), asset("PANEL", "P-2", false)];

  it("keeps every asset while nothing is picked", () => {
    expect(filterFacilityAssets(assets, { assetType: [], status: [], serialNumber: [] })).toEqual(assets);
  });

  it("keeps only the assets matching every filter with a pick", () => {
    expect(
      filterFacilityAssets(assets, { assetType: ["PANEL"], status: ["NON_OPERATIONAL"], serialNumber: [] }),
    ).toEqual([assets[2]]);
    expect(filterFacilityAssets(assets, { assetType: [], status: [], serialNumber: ["B-1", "P-1"] })).toEqual([
      assets[0],
      assets[1],
    ]);
  });

  it("knows when any filter has a pick", () => {
    expect(hasAssetFilters({ assetType: [], status: [], serialNumber: [] })).toBe(false);
    expect(hasAssetFilters({ assetType: [], status: ["OPERATIONAL"], serialNumber: [] })).toBe(true);
  });
});

describe("toFacilityAmcItem", () => {
  it("reads the AMC, its vendor, visits and the serial numbers of the assets it covers", () => {
    expect(
      toFacilityAmcItem({
        id: "c1",
        project: { name: "Project One" },
        configurationStartDate: JAN_5_2026,
        vendor: { name: "Solar Co" },
        durationMonths: 12,
        visitFrequencyMonths: 3,
        totalVisits: 4,
        completedVisits: 1,
        status: "ACTIVE",
        assetsAmc: [{ asset: { serialNumber: "P-1" } }, { asset: null }, { asset: { serialNumber: "B-1" } }],
      }),
    ).toEqual({
      id: "c1",
      projectName: "Project One",
      startDate: "05 January 2026",
      vendorName: "Solar Co",
      durationMonths: "12",
      visitFrequencyMonths: "3",
      visits: "1/4",
      status: "ACTIVE",
      assetSerialNumbers: ["P-1", "B-1"],
    });
  });

  it("shows a dash for the visits while the total is unknown", () => {
    expect(toFacilityAmcItem({ id: "c2" })).toMatchObject({ visits: "-", vendorName: "-", assetSerialNumbers: [] });
  });
});
