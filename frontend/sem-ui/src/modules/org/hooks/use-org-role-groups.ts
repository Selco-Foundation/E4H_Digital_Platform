import { fetchMdmsMasters, tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import type { OrgRoleGroup } from "../types/organisation";

/** Every MDMS `Organisation.OrgRoleGroups` entry; narrow them with `roleGroupsForOrganisation`. */
export function useOrgRoleGroups() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["org-role-groups", tenantId()],
    enabled: Boolean(accessToken),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(tenantId(), "Organisation", ["OrgRoleGroups"], accessToken!, user);
      return (masters.OrgRoleGroups ?? []) as OrgRoleGroup[];
    },
  });
}
