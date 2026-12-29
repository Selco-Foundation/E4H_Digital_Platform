import { useAuthStore } from "@/shared";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { searchOrganisations, searchOrgUsers } from "../services/organisation";
import type { OrgType } from "../types/organisation";
import { isOrgPlatformAdmin, isSingleOrgAdmin } from "../utils/access";
import { toOrganisation } from "../utils/organisation-mapping";

interface UseOrganisationsOptions {
  orgType: OrgType;
  /** Partial match on the organisation's name or code. */
  searchText?: string;
  status?: string;
  pageOffset?: number;
  pageSize?: number;
}

/** One page of the platform or vendor organisations. Platform admins only. */
export function useOrganisations({
  orgType,
  searchText,
  status,
  pageOffset = 0,
  pageSize = 10,
}: UseOrganisationsOptions) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["org-organisations", orgType, searchText, status, pageOffset, pageSize],
    enabled: Boolean(accessToken) && isOrgPlatformAdmin(user?.roles),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const data = await searchOrganisations(
        { orgType, ...(searchText ? { searchText } : {}), ...(status ? { orgStatus: status } : {}) },
        { limit: pageSize, offset: pageOffset },
        accessToken!,
        user,
      );
      return {
        organisations: (data.organisations ?? []).map(toOrganisation),
        totalCount: data.TotalCount ?? 0,
      };
    },
  });
}

/** One organisation, or null when there is none with this id that the user may see. */
export function useOrganisationDetails(organisationId: string) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  return useQuery({
    queryKey: ["org-organisation-details", organisationId],
    enabled: Boolean(accessToken && organisationId),
    queryFn: async () => {
      const data = await searchOrganisations({ id: organisationId }, { limit: 1 }, accessToken!, user);
      const record = data.organisations?.[0];
      return record ? toOrganisation(record) : null;
    },
  });
}

/** The id of the organisation the signed-in admin belongs to, or null when they aren't linked to one. */
export function useOwnOrganisationId() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const userUuid = user?.uuid;

  return useQuery({
    queryKey: ["org-own-organisation", userUuid],
    enabled: Boolean(accessToken && userUuid) && isSingleOrgAdmin(user?.roles),
    queryFn: async () => {
      const data = await searchOrgUsers({ userIds: [userUuid!] }, { limit: 1 }, accessToken!, user);
      return data.OrgUsers?.[0]?.organizationId ?? null;
    },
  });
}
