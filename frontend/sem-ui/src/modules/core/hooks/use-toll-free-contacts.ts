import {
  aggregateBoundaryCodes,
  fetchMdmsMasters,
  tenantId,
  useAuthStore,
  useBoundary,
  useJurisdictionStore,
} from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { HELP_MDMS_MODULE, TOLL_FREE_MDMS_MASTER } from "../constants/help";
import { filterTollFreeStatesByCodes, toTollFreeStates } from "../utils/help-content";

/**
 * CRM toll-free numbers from `common-masters.CRMTollFreeContact`, kept to the state(s) the user
 * works in, found from their jurisdiction through the boundary service.
 */
export function useTollFreeContacts() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const jurisdictionBoundaries = useJurisdictionStore((state) => state.boundaries);
  const stateTenantId = tenantId();

  const jurisdictionCodes = useMemo(
    () => aggregateBoundaryCodes(jurisdictionBoundaries),
    [jurisdictionBoundaries],
  );
  const boundary = useBoundary(jurisdictionCodes);

  const contacts = useQuery({
    queryKey: ["core-toll-free-contacts", stateTenantId],
    enabled: Boolean(accessToken),
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const masters = await fetchMdmsMasters(
        stateTenantId,
        HELP_MDMS_MODULE,
        [TOLL_FREE_MDMS_MASTER],
        accessToken!,
        user,
      );
      return toTollFreeStates(masters[TOLL_FREE_MDMS_MASTER]);
    },
  });

  const states = useMemo(
    () =>
      filterTollFreeStatesByCodes(
        contacts.data ?? [],
        (boundary.data?.states ?? []).map((state) => state.code),
      ),
    [contacts.data, boundary.data],
  );

  return {
    states,
    isLoading: contacts.isLoading || boundary.isLoading,
    isError: contacts.isError || boundary.isError,
    refetch: () => {
      if (contacts.isError) void contacts.refetch();
      if (boundary.isError) void boundary.refetch();
    },
  };
}
