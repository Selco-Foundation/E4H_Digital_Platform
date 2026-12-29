/** The rectification flag comes either on its own or as an entry of `fields`. */
export interface ActivityAdditionalDetails {
  rectificationSite?: unknown;
  fields?: Array<{ key?: string; value?: unknown }>;
  systemType?: string;
  solarSolutionDesignType?: string;
  customSolarSolutionDesignType?: string;
  totalSystemCapacity?: string;
  customTotalSystemCapacity?: string;
}

export interface ActivityFacilityRecord {
  id?: string;
  activityType?: string;
  status?: string;
  activatedAt?: number;
  completedAt?: number;
  fieldPlan?: { name?: string; endDate?: number; project?: { name?: string } };
  facility?: {
    facility_name?: string;
    facility_type?: string;
    boundary?: { district?: string; block?: string };
  };
  additionalDetails?: ActivityAdditionalDetails;
}

export interface WorkflowDocument {
  fileStoreId?: string;
  documentType?: string;
}

export interface WorkflowStep {
  id?: string;
  action?: string;
  state?: { state?: string };
  auditDetails?: { lastModifiedTime?: number };
  documents?: WorkflowDocument[];
}

export interface ActivityTransaction {
  processInstanceId?: string;
  comments?: Array<{ assetType?: string; commentMessage?: string }>;
}

export interface ActivitySearchResponse {
  facility?: Array<{
    activityFacility?: ActivityFacilityRecord;
    workflow?: WorkflowStep[];
    transactions?: ActivityTransaction[];
  }>;
  TotalCount?: number;
}

/** The `ActivityFacility` criteria of `/activity/v1/activities/_search`. */
export interface ActivitySearchCriteria {
  ids?: string[];
  facilityIds?: string[];
  activityCodes?: string[];
}

export interface AssetRecord {
  assetId?: string;
  /** PANEL, BATTERY or INVERTER. */
  assetTypeID?: string;
  system?: string;
  brandID?: string;
  modelNumber?: string;
  serialNumber?: string;
  isOperational?: boolean;
  warrantyStartDate?: number | string;
  warrantyDuration?: number | string;
  assetDetails?: {
    panelCapacity?: number | string;
    batteryCapacity?: number | string;
    inverterCapacity?: number | string;
    capacityUnit?: string;
    /** Spelt this way by asset-registry. */
    invertorCapacityUnit?: string;
    batteryVoltage?: number | string;
    voltageUnit?: string;
  };
  documents?: Array<{ documentType?: string; fileStore?: string }>;
}

/** The `criteria` of `/asset-registry/v1/asset/_search`. */
export interface AssetSearchCriteria {
  facilityID?: string;
  activityFacilityID?: string;
  assetType?: string[];
  serialNumber?: string[];
  isOperational?: boolean;
}

export interface AmcConfigurationRecord {
  id?: string;
  project?: { name?: string };
  vendor?: { name?: string };
  configurationStartDate?: number;
  durationMonths?: number;
  visitFrequencyMonths?: number;
  status?: string;
  completedVisits?: number;
  totalVisits?: number;
}

export interface AmcConfigurationResponse {
  AmcConfigurations?: AmcConfigurationRecord[];
  TotalCount?: number;
}

export interface AmcAssetResponse {
  AssetAmcs?: Array<{ asset?: { serialNumber?: string } }>;
}

export interface AmcVisitRecord {
  id?: string;
  status?: string;
  scheduledDate?: number;
  processInstances?: Array<{ action?: string; documents?: WorkflowDocument[] }>;
}

export interface AmcVisitResponse {
  ScheduledVisits?: AmcVisitRecord[];
}

/** The `searchCriteria` of the asset-amc searches. */
export interface AmcSearchCriteria {
  facilityIds?: string[];
  amcConfigurationIds?: string[];
}
