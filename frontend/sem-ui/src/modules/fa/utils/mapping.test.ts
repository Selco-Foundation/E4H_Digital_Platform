import { describe, expect, it } from "vitest";
import { isRectificationSite, toActivityRow } from "./activities";
import { formatMonths, visitReportId } from "./amc";
import { groupByType, toAsset } from "./assets";
import { dispositionFileName, readableSize } from "./files";
import { facilityAdminBoundaries } from "./jurisdiction-scope";
import { toVendorOptions, vendorChanges, withMappedVendors } from "./vendor-options";

describe("facilityAdminBoundaries", () => {
  it("keeps the jurisdictions of the Facility Admin role, and those with no roles", () => {
    expect(
      facilityAdminBoundaries([
        { boundary: "S1", roles: [{ code: "FACILITY_ADMIN" }] },
        { boundary: "S2", roles: [{ code: "OTHER" }] },
        { boundary: "S3" },
      ]),
    ).toEqual(["S1", "S3"]);
  });

  it("is null, for don't narrow, when none are known", () => {
    expect(facilityAdminBoundaries(undefined)).toBeNull();
    expect(facilityAdminBoundaries([{ boundary: "S2", roles: [{ code: "OTHER" }] }])).toBeNull();
  });
});

describe("vendor options", () => {
  it("shows the code of vendors that share a name", () => {
    expect(
      toVendorOptions([
        { code: "V2", name: "Sun" },
        { code: "V1", name: "sun " },
        { code: "V3", name: "Moon" },
        { name: "No code" },
      ]).map((vendor) => vendor.name),
    ).toEqual(["Moon", "sun (V1)", "Sun (V2)"]);
  });

  it("keeps a mapped vendor that is no longer active, and tells what changed", () => {
    const [active, mapped] = [[{ code: "V1", name: "A" }], [{ code: "V9", name: "Old" }]];
    expect(withMappedVendors(active, mapped).map((vendor) => vendor.code)).toEqual(["V1", "V9"]);
    expect(vendorChanges(mapped, active)).toEqual({ added: active, removed: mapped });
  });
});

describe("activities", () => {
  it.each([
    [{ rectificationSite: "Yes" }, true],
    [{ rectificationSite: false }, false],
    [{ fields: [{ key: "rectificationSite", value: "true" }] }, true],
    [undefined, false],
  ])("reads the rectification flag of %j", (details, expected) => {
    expect(isRectificationSite(details)).toBe(expected);
  });

  it("ends an assessment on its plan's end date", () => {
    const endDate = new Date(2026, 0, 31).getTime();
    const row = toActivityRow({ id: "a1", activityType: "Assessment", fieldPlan: { endDate } });
    expect(row).toEqual(expect.objectContaining({ isAssessment: true, startDate: "", endDate: "01/31/2026" }));
  });
});

describe("assets", () => {
  it("reads the capacity by asset type, and the asset photos only", () => {
    const asset = toAsset({
      assetId: "x",
      assetTypeID: "INVERTER",
      assetDetails: { inverterCapacity: 5, invertorCapacityUnit: "kVA" },
      documents: [
        { documentType: "asset", fileStore: "f1" },
        { documentType: "INVOICE", fileStore: "f2" },
      ],
    });
    expect(asset).toEqual(expect.objectContaining({ name: "Inverter", capacity: "5 kVA", photoIds: ["f1"] }));
    expect(toAsset({ assetTypeID: "PANEL" }).capacity).toBe("");
  });

  it("groups by type in the order the types appear", () => {
    const assets = ["PANEL", "BATTERY", "PANEL"].map((assetTypeID, index) => toAsset({ assetTypeID, assetId: `${index}` }));
    expect(groupByType(assets).map((group) => group.map((asset) => asset.id))).toEqual([["0", "2"], ["1"]]);
  });
});

describe("AMC", () => {
  it.each([
    [undefined, ""],
    [1, "1 Month"],
    [6, "6 Months"],
    [12, "1 Year"],
    [24, "2 Years"],
  ])("writes %s months as %j", (months, text) => {
    expect(formatMonths(months)).toBe(text);
  });

  it("has a visit report only once the visit is approved", () => {
    const documents = [{ documentType: "AMC_INSTALLATION_FORM", fileStoreId: "f1" }];
    expect(visitReportId({ processInstances: [{ action: "APPROVE", documents }] })).toBe("f1");
    expect(visitReportId({ processInstances: [{ action: "SUBMIT", documents }] })).toBeUndefined();
  });
});

describe("files", () => {
  it.each([
    [`attachment; filename="My file.xlsx"`, "My file.xlsx"],
    ["attachment; filename=a.xlsx", "a.xlsx"],
    ["attachment; filename=a.xlsx; filename*=UTF-8''b%20c.xlsx", "b c.xlsx"],
    [undefined, ""],
  ])("reads the name in %j", (header, name) => {
    expect(dispositionFileName(header)).toBe(name);
  });

  it("writes sizes in the largest whole unit", () => {
    expect(readableSize(1536)).toBe("1.5 KB");
    expect(readableSize(0)).toBe("");
    expect(readableSize(NaN)).toBe("");
  });
});
