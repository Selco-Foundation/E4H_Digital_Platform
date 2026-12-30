// Raw `/asset-registry/v1/asset/_search` shapes: only the fields the review page reads.
// The endpoint answers with a bare array of assets, not an envelope.

export interface RegistryAssetDocument {
  documentType?: string;
  /** The filestore id. */
  fileStore?: string;
}

export interface RegistryAsset {
  assetId?: string;
  /** PANEL, BATTERY or INVERTER. */
  assetTypeID?: string;
  serialNumber?: string;
  system?: string;
  brandID?: string;
  modelNumber?: string;
  warrantyStartDate?: number;
  warrantyDuration?: number | string;
  isOperational?: boolean;
  assetDetails?: {
    /** A battery's voltage, with its unit in `voltageUnit`. */
    batteryVoltage?: number | string;
    voltageUnit?: string;
    panelCapacity?: number | string;
    batteryCapacity?: number | string;
    inverterCapacity?: number | string;
    capacityUnit?: string;
    /** The inverter's unit field, as the backend spells it. */
    invertorCapacityUnit?: string;
    isPotentialDuplicate?: boolean;
    duplicateFacilityName?: string | string[];
  };
  documents?: RegistryAssetDocument[];
}

export type AssetSearchResponse = RegistryAsset[];
