import type { AssetRecord } from "../types/activity";
import { formatDayFirst } from "./dates";

const ASSET_NAMES: Record<string, string> = { PANEL: "Panel", BATTERY: "Battery", INVERTER: "Inverter" };

const withUnit = (value: number | string | undefined, unit: string | undefined) =>
  value === undefined || value === null || value === "" ? "" : [value, unit].filter(Boolean).join(" ");

function assetCapacity({ assetTypeID, assetDetails: details }: AssetRecord): string {
  switch (assetTypeID) {
    case "PANEL":
      return withUnit(details?.panelCapacity, details?.capacityUnit);
    case "BATTERY":
      return withUnit(details?.batteryCapacity, details?.capacityUnit);
    case "INVERTER":
      return withUnit(details?.inverterCapacity, details?.invertorCapacityUnit);
    default:
      return "";
  }
}

export interface Asset {
  id: string;
  type: string;
  name: string;
  system?: string;
  capacity: string;
  /** Batteries only. */
  voltage: string;
  brand?: string;
  modelNumber?: string;
  serialNumber?: string;
  isOperational: boolean;
  warrantyStartDate: string;
  warrantyDuration: string;
  /** The file store ids of its photos. */
  photoIds: string[];
}

export function toAsset(record: AssetRecord): Asset {
  const type = record.assetTypeID ?? "";
  return {
    id: record.assetId ?? record.serialNumber ?? "",
    type,
    name: ASSET_NAMES[type] ?? "",
    system: record.system,
    capacity: assetCapacity(record),
    voltage: type === "BATTERY" ? withUnit(record.assetDetails?.batteryVoltage, record.assetDetails?.voltageUnit) : "",
    brand: record.brandID,
    modelNumber: record.modelNumber,
    serialNumber: record.serialNumber,
    isOperational: Boolean(record.isOperational),
    warrantyStartDate: formatDayFirst(record.warrantyStartDate),
    warrantyDuration: withUnit(record.warrantyDuration, "Years"),
    photoIds: (record.documents ?? []).flatMap((document) =>
      document.documentType?.toUpperCase() === "ASSET" && document.fileStore ? [document.fileStore] : [],
    ),
  };
}

/** The assets of each type, in the order the types first appear. */
export function groupByType(assets: Asset[]): Asset[][] {
  const groups = new Map<string, Asset[]>();
  for (const asset of assets) {
    groups.set(asset.type, [...(groups.get(asset.type) ?? []), asset]);
  }
  return [...groups.values()];
}
