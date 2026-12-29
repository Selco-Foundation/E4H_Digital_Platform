import { tenantId, useAuthStore } from "@/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MASTER_STALE_MS, VENDOR_SEARCH_PAGE_SIZE } from "../constants/config";
import { searchFacilityVendors, updateFacilityVendors } from "../services/facility";
import { searchActiveVendors } from "../services/lookups";
import type { VendorOrganisationRecord } from "../types/facility";
import { toVendorOptions } from "../utils/vendor-options";

/** Every active vendor organisation, sorted by name. */
export function useVendorOrganisations() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-vendor-organisations", tenantId()],
    enabled: Boolean(accessToken),
    staleTime: MASTER_STALE_MS,
    queryFn: async () => {
      const organisations: VendorOrganisationRecord[] = [];
      for (let offset = 0; ; offset += VENDOR_SEARCH_PAGE_SIZE) {
        const data = await searchActiveVendors({ limit: VENDOR_SEARCH_PAGE_SIZE, offset }, accessToken!, user);
        const page = data.organisations ?? [];
        organisations.push(...page);
        if (page.length < VENDOR_SEARCH_PAGE_SIZE) {
          return toVendorOptions(organisations);
        }
      }
    },
  });
}

/** The vendor organisations mapped to a facility, sorted by name. */
export function useFacilityVendors(facilityId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["fa-facility-vendors", facilityId],
    enabled: Boolean(accessToken && facilityId),
    queryFn: async () => {
      const data = await searchFacilityVendors({ tenantId: tenantId(), facilityId }, accessToken!, user);
      return toVendorOptions(data.organisations);
    },
  });
}

export function useUpdateFacilityVendors(facilityId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (organisationCodes: string[]) =>
      updateFacilityVendors({ tenantId: tenantId(), facilityId, organisationCodes }, accessToken!, user),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["fa-facility-vendors", facilityId] }),
  });
}
