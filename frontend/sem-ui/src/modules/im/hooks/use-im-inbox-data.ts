import { useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { INCIDENT_BUSINESS_SERVICE } from "../constants/inbox";
import { RESOLVED_APPLICATION_STATUSES } from "../constants/workflow";
import { searchInbox } from "../services/inbox";
import type { ImInboxSearchParams } from "../types/inbox";
import { defaultReporterType, defaultsToAssignedToMe, hasImAccess } from "../utils/access";
import { flattenInboxFilters } from "../utils/inbox-filters";
import {
  combineInboxResponses,
  normalizeInboxResponse,
  sumStatusCounts,
} from "../utils/inbox-transform";

/**
 * Home page tiles: the totals of the inbox's default view (E4H "Incident" tickets, the user's
 * default tab, no jurisdiction), requested the same way as the list so the numbers match it.
 */
export function useImInboxSummary() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  const filters = {
    limit: 10,
    offset: 0,
    services: [INCIDENT_BUSINESS_SERVICE],
    sortOrder: "DESC",
    reporterType: defaultReporterType(user?.roles),
  };
  const assignedToMe = defaultsToAssignedToMe(user?.roles);
  const enabled = Boolean(accessToken && employeeTenantId && hasImAccess(user?.roles));

  return useQuery({
    queryKey: ["im-inbox-summary", employeeTenantId, filters, assignedToMe],
    enabled,
    staleTime: 30_000,
    queryFn: async () => {
      const data = await searchInbox(employeeTenantId!, undefined, filters, accessToken!, user, assignedToMe);
      const normalized = normalizeInboxResponse(data);
      return {
        totalCount: normalized.total,
        nearingSlaCount: normalized.nearingSlaCount,
        resolvedCount: sumStatusCounts(normalized.statusArray, RESOLVED_APPLICATION_STATUSES),
      };
    },
  });
}

/** The inbox list, requested the way micro-ui's useInboxData does for E4H tickets. */
export function useImInboxData(searchParams: ImInboxSearchParams) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const employeeTenantId = useAuthStore((state) => state.employeeTenantId);

  const flattened = flattenInboxFilters(searchParams, {
    limit: searchParams.limit ?? 10,
    offset: searchParams.offset ?? 0,
    services: [INCIDENT_BUSINESS_SERVICE],
    sortOrder: "DESC",
  });
  const assignedToMe =
    searchParams.filters?.wfFilters?.assignedToMe ?? defaultsToAssignedToMe(user?.roles);
  // What "assigned to me" means per role is the backend's decision, so no assignee is ever sent
  // alongside the flag.
  const filters = {
    ...flattened,
    // A facility user always sees one reporter type tab; "By Me" until they pick another.
    reporterType: flattened.reporterType ?? defaultReporterType(user?.roles),
    assignee: assignedToMe ? undefined : flattened.assignee,
    applicationNumber: searchParams.applicationNumber || undefined,
  };

  const enabled = Boolean(accessToken && employeeTenantId && hasImAccess(user?.roles));

  return useQuery({
    queryKey: ["im-inbox", employeeTenantId, filters, assignedToMe],
    enabled,
    staleTime: 30_000,
    queryFn: async () => {
      // No jurisdiction: the inbox derives the caller's scope from HRMS (micro-ui only sends one
      // when the user narrowed it, which sem-ui has no control for yet).
      const data = await searchInbox(
        employeeTenantId!,
        undefined,
        filters,
        accessToken!,
        user,
        assignedToMe,
      );
      const normalized = normalizeInboxResponse(data);
      return {
        combinedRes: combineInboxResponses(normalized.items, user),
        total: normalized.total,
        statusArray: normalized.statusArray,
      };
    },
  });
}
