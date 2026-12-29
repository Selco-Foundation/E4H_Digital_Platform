import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";

/** The statuses an organisation can have: the MDMS `Organisation.OrgStatus` codes. */
export function useOrgStatusCodes() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["org-status-codes", tenantId()],
    enabled: Boolean(accessToken),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(tenantId(), "Organisation", ["OrgStatus"], accessToken!, user);
      const rows = (masters.OrgStatus ?? []) as Array<{ code?: string }>;
      return rows.flatMap((row) => (row.code ? [row.code] : []));
    },
  });
}
