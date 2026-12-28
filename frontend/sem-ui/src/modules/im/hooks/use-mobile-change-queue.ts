import {
  searchMobileChangeRequests,
  tenantId,
  toMobileChangeRequestPage,
  useAuthStore,
} from "@/shared";
import { useQuery } from "@tanstack/react-query";

/** Shared by the queue and the decisions, so an approve/reject refetches the list. */
export const MOBILE_CHANGE_QUEUE_KEY = "im-mobile-change-requests";

interface QueueCriteria {
  /** Statuses to list; omit for all. */
  status?: string[];
  limit: number;
  offset: number;
}

/**
 * One page of everyone's mobile number change requests, for the CRM
 * (micro-ui's `useMobileChangeRequests` on the approval queue).
 * Pass `enabled: false` for anyone who isn't a CRM.
 */
export function useMobileChangeQueue(criteria: QueueCriteria, { enabled }: { enabled: boolean }) {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const searchCriteria = { tenantId: user?.tenantId || tenantId(), ...criteria };

  const query = useQuery({
    queryKey: [MOBILE_CHANGE_QUEUE_KEY, searchCriteria],
    enabled: enabled && Boolean(accessToken),
    // Another CRM may decide a request at any time, so never serve a stale list.
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async () =>
      toMobileChangeRequestPage(await searchMobileChangeRequests(searchCriteria, accessToken!, user)),
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}
