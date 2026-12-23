import { describe, expect, it } from "vitest";
import type { RegistryAsset } from "../../types/asset";
import { assetCapacity, assetImageFileStoreIds, toAssetGroups } from "./asset-mapping";

const panel = (overrides: Partial<RegistryAsset> = {}): RegistryAsset => ({
  assetId: "a1",
  assetTypeID: "PANEL",
  serialNumber: "SN1",
  system: "MAIN",
  brandID: "BRAND1",
  warrantyStartDate: new Date(2026, 1, 3).getTime(),
  warrantyDuration: 5,
  assetDetails: { panelCapacity: 550, capacityUnit: "Wp" },
  documents: [
    { documentType: "ASSET", fileStore: "img1" },
    { documentType: "INVOICE", fileStore: "inv1" },
  ],
  ...overrides,
});

describe("assetCapacity", () => {
  it("reads each type's own capacity field and unit", () => {
    expect(assetCapacity(panel())).toBe("550 Wp");
    expect(
      assetCapacity({ assetTypeID: "BATTERY", assetDetails: { batteryCapacity: 150, capacityUnit: "Ah" } }),
    ).toBe("150 Ah");
    expect(
      assetCapacity({ assetTypeID: "INVERTER", assetDetails: { inverterCapacity: 3, invertorCapacityUnit: "kVA" } }),
    ).toBe("3 kVA");
  });

  it("is undefined without a value", () => {
    expect(assetCapacity({ assetTypeID: "PANEL" })).toBeUndefined();
  });
});

describe("assetImageFileStoreIds", () => {
  it("keeps only the asset's own photos", () => {
    expect(assetImageFileStoreIds(panel())).toEqual(["img1"]);
  });
});

describe("toAssetGroups", () => {
  it("groups assets by type, with the type's details from its first asset", () => {
    const groups = toAssetGroups(
      [
        panel(),
        panel({
          assetId: "a2",
          serialNumber: "SN2",
          assetDetails: {
            panelCapacity: 550,
            capacityUnit: "Wp",
            isPotentialDuplicate: true,
            duplicateFacilityName: ["PHC Two", "PHC Three"],
          },
          documents: [],
        }),
        { assetId: "b1", assetTypeID: "BATTERY", serialNumber: "BS1" },
      ],
      { img1: "https://files/img1" },
    );

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      assetType: "PANEL",
      count: 2,
      system: "MAIN",
      capacity: "550 Wp",
      warrantyStartDate: "03/02/2026",
      warrantyDuration: "5",
      brand: "BRAND1",
    });
    expect(groups[0].items).toEqual([
      {
        assetId: "a1",
        serialNumber: "SN1",
        capacity: "550 Wp",
        isPotentialDuplicate: false,
        duplicateFacilityNames: [],
        imageUrls: ["https://files/img1"],
      },
      {
        assetId: "a2",
        serialNumber: "SN2",
        capacity: "550 Wp",
        isPotentialDuplicate: true,
        duplicateFacilityNames: ["PHC Two", "PHC Three"],
        imageUrls: [],
      },
    ]);
    expect(groups[1]).toMatchObject({ assetType: "BATTERY", count: 1, warrantyStartDate: undefined });
  });

  it("accepts a single duplicate facility name", () => {
    const [group] = toAssetGroups([
      panel({ assetDetails: { isPotentialDuplicate: true, duplicateFacilityName: "PHC Two" } }),
    ]);

    expect(group.items[0].duplicateFacilityNames).toEqual(["PHC Two"]);
  });
});
