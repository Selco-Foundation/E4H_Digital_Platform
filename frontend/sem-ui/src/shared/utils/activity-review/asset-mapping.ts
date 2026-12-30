import type { RegistryAsset } from "../../types/asset";
import type { ReviewAssetGroup, ReviewAssetItem } from "../../types/facility-review";

function joinValue(value: unknown, unit: unknown): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return unit ? `${value} ${unit}` : String(value);
}

/** An asset's capacity with its unit; each asset type keeps it in its own field. */
export function assetCapacity(asset: RegistryAsset): string | undefined {
  const details = asset.assetDetails;
  switch (asset.assetTypeID) {
    case "PANEL":
      return joinValue(details?.panelCapacity, details?.capacityUnit);
    case "BATTERY":
      return joinValue(details?.batteryCapacity, details?.capacityUnit);
    case "INVERTER":
      return joinValue(details?.inverterCapacity, details?.invertorCapacityUnit);
    default:
      return undefined;
  }
}

/** The filestore ids of an asset's own photos. */
export function assetImageFileStoreIds(asset: RegistryAsset): string[] {
  return (asset.documents ?? [])
    .filter((document) => document.documentType?.toUpperCase() === "ASSET" && document.fileStore)
    .map((document) => document.fileStore!);
}

function warrantyStartDate(epoch: number | undefined): string | undefined {
  if (!epoch) {
    return undefined;
  }
  return new Date(epoch).toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function toItem(asset: RegistryAsset, urlsByFileStoreId: Record<string, string>): ReviewAssetItem {
  const duplicates = asset.assetDetails?.duplicateFacilityName;
  return {
    assetId: asset.assetId,
    serialNumber: asset.serialNumber,
    capacity: assetCapacity(asset),
    isPotentialDuplicate: asset.assetDetails?.isPotentialDuplicate === true,
    duplicateFacilityNames: (Array.isArray(duplicates) ? duplicates : duplicates ? [duplicates] : []).filter(Boolean),
    imageUrls: assetImageFileStoreIds(asset)
      .map((id) => urlsByFileStoreId[id])
      .filter((url): url is string => Boolean(url)),
  };
}

/**
 * The installation's assets as review sections: one per asset type, in the order the types first
 * appear. The type's details are read from its first asset.
 */
export function toAssetGroups(
  assets: RegistryAsset[],
  urlsByFileStoreId: Record<string, string> = {},
): ReviewAssetGroup[] {
  const groups = new Map<string, ReviewAssetGroup>();

  for (const asset of assets) {
    const assetType = asset.assetTypeID ?? "";
    const group = groups.get(assetType);
    if (group) {
      group.count += 1;
      group.items.push(toItem(asset, urlsByFileStoreId));
      continue;
    }
    groups.set(assetType, {
      assetType,
      count: 1,
      system: asset.system,
      capacity: assetCapacity(asset),
      warrantyStartDate: warrantyStartDate(asset.warrantyStartDate),
      warrantyDuration:
        asset.warrantyDuration === undefined || asset.warrantyDuration === null || asset.warrantyDuration === ""
          ? undefined
          : String(asset.warrantyDuration),
      brand: asset.brandID,
      items: [toItem(asset, urlsByFileStoreId)],
    });
  }

  return [...groups.values()];
}
