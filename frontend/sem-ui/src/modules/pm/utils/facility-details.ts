import type { ActivityFacilityRecord, RegistryAsset } from "@/shared";
import { assetCapacity, isRectificationSite } from "@/shared";
import type { AmcConfiguration } from "../types/amc-plan";
import type {
  FacilityActivityItem,
  FacilityAmcItem,
  FacilityAssetFilters,
  FacilityAssetItem,
  FacilityDetail,
  FacilityDetailMasters,
  FacilityDetailsTab,
  MasterOption,
} from "../types/facility-details";
import type { RegistryFacility } from "../types/facility-registry";
import { ASSESSMENT_ACTIVITY_CODE } from "./assessment-plan-wizard";
import { formatEpochDdMonthYyyy } from "./date-format";

export const FACILITY_DETAILS_TABS: FacilityDetailsTab[] = ["activity", "asset", "amc"];

/** The category whose facilities carry HFR and NIN ids. */
export const HEALTH_FACILITY_CATEGORY = "HEALTH";

/** The asset status filter's codes, as installation-ui's. */
export const ASSET_STATUS_FILTER_CODES = ["OPERATIONAL", "NON_OPERATIONAL"] as const;

/** The tab in the URL, or Activity, the tab installation-ui opens on. */
export function toFacilityDetailsTab(value: unknown): FacilityDetailsTab {
  return FACILITY_DETAILS_TABS.includes(value as FacilityDetailsTab) ? (value as FacilityDetailsTab) : "activity";
}

function textOr(value: string | number | null | undefined): string {
  return value === null || value === undefined || value === "" ? "-" : String(value);
}

/** MDMS rows as code/name options; a row without a code is dropped, one without a name shows its code. */
export function toMasterOptions(rows: unknown[] | undefined): MasterOption[] {
  return ((rows ?? []) as Array<Partial<MasterOption> | null>)
    .filter((row): row is Partial<MasterOption> & { code: string } => Boolean(row?.code))
    .map((row) => ({ code: row.code, name: row.name || row.code }));
}

/** MDMS `asset-registry.AssetTypeSchema`: one record whose `AssetType` lists the asset types. */
export function toAssetTypeOptions(rows: unknown[] | undefined): MasterOption[] {
  const schema = (rows?.[0] ?? null) as { AssetType?: unknown[] } | null;
  return toMasterOptions(schema?.AssetType);
}

function nameOf(options: MasterOption[], code: string | null | undefined): string {
  if (!code) {
    return "-";
  }
  return options.find((option) => option.code === code)?.name ?? code;
}

/** The facility's facts, its MDMS codes named from the masters (the code while a master lacks it). */
export function toFacilityDetail(facility: RegistryFacility, masters: FacilityDetailMasters): FacilityDetail {
  return {
    id: facility.facility_id ?? "",
    facilityName: textOr(facility.facility_name),
    categoryCode: facility.facility_category ?? "",
    categoryName: nameOf(masters.categories, facility.facility_category),
    typeName: nameOf(masters.types, facility.facility_type),
    solarDesignName: nameOf(masters.solarDesigns, facility.facility_details?.solar_solution_design_type),
    pocName: textOr(facility.facility_poc_name),
    pocUsername: textOr(facility.facility_poc_username),
    pocPhone: textOr(facility.facility_poc_phone),
    pocEmail: textOr(facility.facility_poc_email),
    hfrId: textOr(facility.hfr_id),
    ninId: textOr(facility.nin_id),
    latitude: textOr(facility.address?.latitude),
    longitude: textOr(facility.address?.longitude),
    state: facility.boundary?.state ?? "",
    district: facility.boundary?.district ?? "",
    block: facility.boundary?.block ?? "",
  };
}

/**
 * One activity at the facility. An assessment's end is its plan's end date: the assessment flow
 * never sets the activity's own `completedAt`, as installation-ui notes.
 */
export function toFacilityActivityItem(record: ActivityFacilityRecord): FacilityActivityItem {
  const isAssessment = record.activityType?.toUpperCase() === ASSESSMENT_ACTIVITY_CODE;
  return {
    id: record.id,
    activityType: record.activityType ?? "",
    isAssessment,
    isRectificationSite: isRectificationSite(record.additionalDetails),
    projectId: record.fieldPlan?.project?.id ?? "",
    projectName: textOr(record.fieldPlan?.project?.name),
    fieldPlanId: record.fieldPlan?.id ?? record.fieldPlanId ?? "",
    fieldPlanName: textOr(record.fieldPlan?.name),
    startDate: formatEpochDdMonthYyyy(record.activatedAt),
    endDate: formatEpochDdMonthYyyy(isAssessment ? record.fieldPlan?.endDate : record.completedAt),
  };
}

/** A battery's voltage with its unit; other asset types have none. */
function assetVoltage(asset: RegistryAsset): string {
  const details = asset.assetDetails;
  if (asset.assetTypeID !== "BATTERY" || details?.batteryVoltage === undefined || details.batteryVoltage === "") {
    return "";
  }
  return details.voltageUnit ? `${details.batteryVoltage} ${details.voltageUnit}` : String(details.batteryVoltage);
}

export function toFacilityAssetItem(asset: RegistryAsset): FacilityAssetItem {
  return {
    assetId: asset.assetId ?? "",
    assetType: asset.assetTypeID ?? "",
    serialNumber: textOr(asset.serialNumber),
    installationDate: formatEpochDdMonthYyyy(asset.warrantyStartDate),
    isOperational: asset.isOperational === true,
    brand: textOr(asset.brandID),
    modelNumber: textOr(asset.modelNumber),
    capacity: textOr(assetCapacity(asset)),
    voltage: assetVoltage(asset),
  };
}

/** The assets matching every filter that has a pick; a filter with nothing picked lets all through. */
export function filterFacilityAssets(assets: FacilityAssetItem[], filters: FacilityAssetFilters): FacilityAssetItem[] {
  return assets.filter(
    (asset) =>
      (!filters.assetType.length || filters.assetType.includes(asset.assetType)) &&
      (!filters.status.length || filters.status.includes(asset.isOperational ? "OPERATIONAL" : "NON_OPERATIONAL")) &&
      (!filters.serialNumber.length || filters.serialNumber.includes(asset.serialNumber)),
  );
}

export function hasAssetFilters(filters: FacilityAssetFilters): boolean {
  return Object.values(filters).some((codes) => codes.length > 0);
}

/** One AMC of the facility, with the serial numbers of the assets it covers. */
export function toFacilityAmcItem(configuration: AmcConfiguration): FacilityAmcItem {
  const total = configuration.totalVisits;
  return {
    id: configuration.id,
    projectName: textOr(configuration.project?.name),
    startDate: formatEpochDdMonthYyyy(configuration.configurationStartDate),
    vendorName: textOr(configuration.vendor?.name),
    durationMonths: textOr(configuration.durationMonths),
    visitFrequencyMonths: textOr(configuration.visitFrequencyMonths),
    visits: total === null || total === undefined ? "-" : `${configuration.completedVisits ?? 0}/${total}`,
    status: configuration.status ?? "",
    assetSerialNumbers: (configuration.assetsAmc ?? [])
      .map((assetAmc) => assetAmc.asset?.serialNumber ?? "")
      .filter(Boolean),
  };
}
