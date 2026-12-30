import { fetchMdmsMasters, searchActivityFacilities, searchAssets, tenantId, useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchAmcConfigurations } from "../services/amc";
import { searchRegistryFacilities } from "../services/facility-registry";
import type {
  FacilityActivityListResult,
  FacilityAmcListResult,
  FacilityAssetItem,
  FacilityDetail,
  FacilityDetailMasters,
  MasterOption,
} from "../types/facility-details";
import type { RegistryFacility } from "../types/facility-registry";
import { hasPmAccess } from "../utils/access";
import {
  toAssetTypeOptions,
  toFacilityActivityItem,
  toFacilityAmcItem,
  toFacilityAssetItem,
  toFacilityDetail,
  toMasterOptions,
} from "../utils/facility-details";

export const FACILITY_DETAIL_QUERY_KEY = "pm-facility-detail";

function useSession() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);
  return { accessToken, user, employeeTenantId, enabled: Boolean(accessToken && hasPmAccess(user?.roles)) };
}

/** MDMS `facility` masters, to name the facility's category, type and solar design. */
function useFacilityDetailMasters() {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-facility-detail-masters", stateTenantId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<FacilityDetailMasters> => {
      const masters = await fetchMdmsMasters(
        stateTenantId,
        "facility",
        ["FacilityCategory", "FacilityType", "SolarSolutionDesignType"],
        accessToken!,
        user,
      );
      return {
        categories: toMasterOptions(masters.FacilityCategory),
        types: toMasterOptions(masters.FacilityType),
        solarDesigns: toMasterOptions(masters.SolarSolutionDesignType),
      };
    },
  });
}

/**
 * One registered facility's facts; null when no facility has that id. The masters only name its
 * codes, so the facts still show (as codes) when they can't be fetched.
 */
export function useFacilityDetail(facilityId: string | undefined) {
  const { accessToken, user, employeeTenantId, enabled } = useSession();
  const mastersQuery = useFacilityDetailMasters();

  const facilityQuery = useQuery({
    queryKey: [FACILITY_DETAIL_QUERY_KEY, employeeTenantId, facilityId],
    enabled: enabled && Boolean(employeeTenantId && facilityId),
    queryFn: async (): Promise<RegistryFacility | null> => {
      const data = await searchRegistryFacilities(
        { tenantId: [employeeTenantId!], facilityIds: [facilityId!], limit: 1, offset: 0 },
        accessToken!,
        user,
      );
      return data.facilities?.[0] ?? null;
    },
  });

  const masters = mastersQuery.data ?? { categories: [], types: [], solarDesigns: [] };
  const facility = facilityQuery.data;
  const data: FacilityDetail | null | undefined = facility ? toFacilityDetail(facility, masters) : facility;

  return {
    data,
    isPending: facilityQuery.isPending || mastersQuery.isPending,
    isError: facilityQuery.isError,
  };
}

export interface UseFacilityActivitiesOptions {
  facilityId: string | undefined;
  /** MDMS `common-masters.Activities` codes; none means every activity. */
  activityCodes: string[];
  pageOffset?: number;
  pageSize?: number;
}

/** The activities carried out at the facility, newest as the server orders them, a page at a time. */
export function useFacilityActivities(options: UseFacilityActivitiesOptions) {
  const { facilityId, activityCodes, pageOffset = 0, pageSize = 10 } = options;
  const { accessToken, user, employeeTenantId, enabled } = useSession();

  return useQuery({
    queryKey: ["pm-facility-activities", employeeTenantId, facilityId, activityCodes, pageOffset, pageSize],
    enabled: enabled && Boolean(employeeTenantId && facilityId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<FacilityActivityListResult> => {
      const data = await searchActivityFacilities(
        {
          tenantId: employeeTenantId!,
          facilityIds: [facilityId!],
          ...(activityCodes.length ? { activityCodes } : {}),
        },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );
      return {
        activities: (data.facility ?? []).map((row) => toFacilityActivityItem(row.activityFacility)),
        totalCount: data.TotalCount ?? 0,
      };
    },
  });
}

/** Every asset installed at the facility, whichever activity installed it. */
export function useFacilityRegistryAssets(facilityId: string | undefined) {
  const { accessToken, user, employeeTenantId, enabled } = useSession();

  return useQuery({
    queryKey: ["pm-facility-assets", employeeTenantId, facilityId],
    enabled: enabled && Boolean(employeeTenantId && facilityId),
    queryFn: async (): Promise<FacilityAssetItem[]> => {
      const assets = await searchAssets(
        { tenantId: employeeTenantId!, facilityID: facilityId! },
        { limit: 1000, offset: 0 },
        accessToken!,
        user,
      );
      return (Array.isArray(assets) ? assets : []).map(toFacilityAssetItem);
    },
  });
}

/** MDMS `asset-registry.AssetTypeSchema`'s asset types, for the asset tab's filter and names. */
export function useAssetTypes() {
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-asset-types", stateTenantId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<MasterOption[]> => {
      const masters = await fetchMdmsMasters(stateTenantId, "asset-registry", ["AssetTypeSchema"], accessToken!, user);
      return toAssetTypeOptions(masters.AssetTypeSchema);
    },
  });
}

export interface UseFacilityAmcsOptions {
  facilityId: string | undefined;
  pageOffset?: number;
  pageSize?: number;
}

/** The facility's AMCs, a page at a time. */
export function useFacilityAmcs(options: UseFacilityAmcsOptions) {
  const { facilityId, pageOffset = 0, pageSize = 10 } = options;
  const { accessToken, user, enabled } = useSession();
  const stateTenantId = tenantId();

  return useQuery({
    queryKey: ["pm-facility-amcs", stateTenantId, facilityId, pageOffset, pageSize],
    enabled: enabled && Boolean(facilityId),
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<FacilityAmcListResult> => {
      const data = await searchAmcConfigurations(
        { tenantId: stateTenantId, facilityIds: [facilityId!] },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );
      return {
        amcs: (data.AmcConfigurations ?? []).map(toFacilityAmcItem),
        totalCount: data.TotalCount ?? 0,
      };
    },
  });
}
