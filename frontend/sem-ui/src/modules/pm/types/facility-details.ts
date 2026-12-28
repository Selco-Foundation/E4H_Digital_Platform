/** The facility details page's tabs, as installation-ui's. */
export type FacilityDetailsTab = "activity" | "asset" | "amc";

/** One registered facility's facts, as its details page shows them; a missing value is "-". */
export interface FacilityDetail {
  id: string;
  facilityName: string;
  /** The category's code; HEALTH facilities show HFR and NIN ids instead of the PoC's username. */
  categoryCode: string;
  categoryName: string;
  typeName: string;
  solarDesignName: string;
  pocName: string;
  pocUsername: string;
  pocPhone: string;
  pocEmail: string;
  hfrId: string;
  ninId: string;
  latitude: string;
  longitude: string;
  /** Boundary codes; empty when the facility has none. */
  state: string;
  district: string;
  block: string;
}

/** An MDMS option: its code and display name. */
export interface MasterOption {
  code: string;
  name: string;
}

/** MDMS `facility` masters the details page names codes from. */
export interface FacilityDetailMasters {
  categories: MasterOption[];
  types: MasterOption[];
  solarDesigns: MasterOption[];
}

/** One activity carried out at the facility: an installation, an assessment, … */
export interface FacilityActivityItem {
  /** The activity facility's id. */
  id: string;
  /** The activity's code, e.g. INSTALLATION; empty when it has none. */
  activityType: string;
  isAssessment: boolean;
  isRectificationSite: boolean;
  projectId: string;
  projectName: string;
  fieldPlanId: string;
  fieldPlanName: string;
  /** "05 January 2026", or "-". */
  startDate: string;
  endDate: string;
}

export interface FacilityActivityListResult {
  activities: FacilityActivityItem[];
  totalCount: number;
}

/** One asset installed at the facility. */
export interface FacilityAssetItem {
  assetId: string;
  /** PANEL, BATTERY or INVERTER. */
  assetType: string;
  serialNumber: string;
  /** "05 January 2026", or "-". */
  installationDate: string;
  isOperational: boolean;
  brand: string;
  modelNumber: string;
  capacity: string;
  /** Only batteries have one; empty otherwise. */
  voltage: string;
}

/** The asset tab's filters, kept on the page: the whole list is fetched at once. */
export interface FacilityAssetFilters {
  assetType: string[];
  /** OPERATIONAL and/or NON_OPERATIONAL. */
  status: string[];
  serialNumber: string[];
}

export type FacilityAssetFilterKey = keyof FacilityAssetFilters;

/** One AMC of the facility. */
export interface FacilityAmcItem {
  /** The AMC configuration's id. */
  id: string;
  projectName: string;
  /** "05 January 2026", or "-". */
  startDate: string;
  vendorName: string;
  durationMonths: string;
  visitFrequencyMonths: string;
  /** "2/4", or "-" while the total is unknown. */
  visits: string;
  /** The status code; empty when it has none. */
  status: string;
  assetSerialNumbers: string[];
}

export interface FacilityAmcListResult {
  amcs: FacilityAmcItem[];
  totalCount: number;
}
