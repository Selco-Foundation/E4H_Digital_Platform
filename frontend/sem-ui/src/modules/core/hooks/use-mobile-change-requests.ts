import { tenantId, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchMobileChangeRequests } from "../services/mobile-change-request";
import { toMobileChangeRequestViews } from "../utils/mobile-change-request";

/** Shared cache key: every mobile-change mutation invalidates it so the profile tile refetches. */
export const MOBILE_CHANGE_REQUESTS_KEY = "core-mobile-change-requests";

/**
 * The signed-in user's latest mobile number change request, as micro-ui's
 * profile reads it (`useMobileChangeRequests({ criteria: { limit: 1, offset: 0 } })`).
 * The backend returns only the caller's own requests, newest first; a pending
 * one is always the newest because a second can't be raised while one is pending.
 * Pass `enabled: false` for users who can't raise requests.
 */
export function useMobileChangeRequests({ enabled }: { enabled: boolean }) {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const criteria = { tenantId: user?.tenantId || tenantId(), limit: 1, offset: 0 };

  const query = useQuery({
    queryKey: [MOBILE_CHANGE_REQUESTS_KEY, criteria],
    enabled: enabled && Boolean(accessToken),
    // The status is decided by someone else (the CRM), so never serve a stale decision.
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    queryFn: async () =>
      toMobileChangeRequestViews(await searchMobileChangeRequests(criteria, accessToken!, user)),
  });

  return {
    latest: query.data?.[0],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}
