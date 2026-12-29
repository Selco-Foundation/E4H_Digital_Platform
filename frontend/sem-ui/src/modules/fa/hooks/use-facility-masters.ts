import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { MASTER_STALE_MS } from "../constants/config";
import type { CodeName, DesignTypeMaster, FacilityMasters, FacilityTypeMaster } from "../types/facility";

/** The categories, types and solar design types a facility can have (MDMS module `facility`). */
export function useFacilityMasters() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-facility-masters", tenantId()],
    enabled: Boolean(accessToken),
    staleTime: MASTER_STALE_MS,
    queryFn: async (): Promise<FacilityMasters> => {
      const masters = await fetchMdmsMasters(
        tenantId(),
        "facility",
        ["SolarSolutionDesignType", "FacilityType", "FacilityCategory"],
        accessToken!,
        user,
      );
      return {
        categories: (masters.FacilityCategory ?? []) as CodeName[],
        types: (masters.FacilityType ?? []) as FacilityTypeMaster[],
        designTypes: (masters.SolarSolutionDesignType ?? []) as DesignTypeMaster[],
      };
    },
  });
}

/** The name of a code in one of the masters, or the code when it isn't listed. */
export function masterName(rows: CodeName[] | undefined, code: string | undefined): string | undefined {
  return rows?.find((row) => row.code === code)?.name ?? code;
}
