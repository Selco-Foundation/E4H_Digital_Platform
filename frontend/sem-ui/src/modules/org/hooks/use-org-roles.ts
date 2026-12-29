import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import type { OrgRole } from "../types/organisation";

/** Every MDMS `Organisation.OrgRoles` entry: role names, and where each role may be given. */
export function useOrgRoles() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["org-roles", tenantId()],
    enabled: Boolean(accessToken),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(tenantId(), "Organisation", ["OrgRoles"], accessToken!, user);
      return (masters.OrgRoles ?? []) as OrgRole[];
    },
  });
}
