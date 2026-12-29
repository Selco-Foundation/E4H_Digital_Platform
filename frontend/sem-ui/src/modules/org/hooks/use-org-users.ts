import { useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchOrgUsers } from "../services/organisation";
import { toOrgUser } from "../utils/organisation-mapping";

interface UseOrgUsersOptions {
  /** Partial match on the user's name. */
  name?: string;
  /** Users holding any of these roles. */
  roleCodes?: string[];
  enabled?: boolean;
  pageOffset?: number;
  pageSize?: number;
}

/** One page of an organisation's users. */
export function useOrgUsers(
  organisationId: string,
  { name, roleCodes, enabled = true, pageOffset = 0, pageSize = 10 }: UseOrgUsersOptions = {},
) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["org-users", organisationId, name, roleCodes, pageOffset, pageSize],
    enabled: enabled && Boolean(accessToken && organisationId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const data = await searchOrgUsers(
        {
          organizationIds: [organisationId],
          ...(name ? { name } : {}),
          ...(roleCodes?.length ? { roles: roleCodes } : {}),
        },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );
      return { users: (data.OrgUsers ?? []).map(toOrgUser), totalCount: data.TotalCount ?? 0 };
    },
  });
}
