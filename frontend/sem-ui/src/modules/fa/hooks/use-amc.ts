import { useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AMC_CHILD_LIMIT } from "../constants/config";
import { searchAmcAssets, searchAmcConfigurations, searchAmcVisits } from "../services/activity";
import { toAmcRow, visitReportId } from "../utils/amc";
import { formatMonthFirst } from "../utils/dates";
import { loadFiles } from "./load-files";

interface UseAmcConfigurationsOptions {
  facilityId: string;
  pageOffset: number;
  pageSize: number;
}

/** One page of a facility's maintenance contracts, each with the serial numbers of the assets it covers. */
export function useAmcConfigurations({ facilityId, pageOffset, pageSize }: UseAmcConfigurationsOptions) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-amc-configurations", facilityId, pageOffset, pageSize],
    enabled: Boolean(accessToken && facilityId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const page = { limit: pageSize, offset: pageOffset };
      const data = await searchAmcConfigurations({ facilityIds: [facilityId] }, page, accessToken!, user);
      const configurations = await Promise.all(
        (data.AmcConfigurations ?? []).map(async (configuration) => {
          const assets = await searchAmcAssets(
            { amcConfigurationIds: [configuration.id ?? ""] },
            { limit: AMC_CHILD_LIMIT, offset: 0 },
            accessToken!,
            user,
          );
          return toAmcRow(
            configuration,
            (assets.AssetAmcs ?? []).flatMap((entry) => entry.asset?.serialNumber || []),
          );
        }),
      );
      return { configurations, totalCount: data.TotalCount ?? 0 };
    },
  });
}

/** A maintenance contract's visits, with the report of each approved one. */
export function useAmcVisits(configurationId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-amc-visits", configurationId],
    enabled: Boolean(accessToken && configurationId),
    queryFn: async () => {
      const { ScheduledVisits: visits = [] } = await searchAmcVisits(
        { amcConfigurationIds: [configurationId] },
        { limit: AMC_CHILD_LIMIT, offset: 0 },
        accessToken!,
        user,
      );
      const files = await loadFiles(
        visits.flatMap((visit) => visitReportId(visit) ?? []),
        accessToken!,
        user,
      );
      return visits.map((visit, index) => ({
        id: visit.id ?? String(index),
        status: visit.status?.toUpperCase() ?? "",
        date: formatMonthFirst(visit.scheduledDate),
        report: files.get(visitReportId(visit) ?? ""),
      }));
    },
  });
}
