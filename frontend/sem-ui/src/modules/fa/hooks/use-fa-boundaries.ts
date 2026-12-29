import { fetchBoundaryRelations, useAuthStore } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { searchOwnEmployee } from "../services/lookups";
import { facilityAdminBoundaries } from "../utils/jurisdiction-scope";

/** The user's jurisdictions, read again on each visit so an admin's change shows without signing in again. */
function useFaJurisdictions() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const userName = user?.userName;

  return useQuery({
    queryKey: ["fa-jurisdictions", userName],
    enabled: Boolean(accessToken && userName),
    staleTime: 0,
    retry: false,
    queryFn: async () => (await searchOwnEmployee(userName!, accessToken!, user)).Employees?.[0]?.jurisdictions ?? [],
  });
}

/**
 * The boundaries the user works in as a Facility Admin, with their parents and children, for every
 * picker here. When their jurisdictions can't be read nothing is narrowed: showing every boundary is
 * a smaller problem than showing none.
 */
export function useFaBoundaries() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const jurisdictions = useFaJurisdictions();
  const codes = facilityAdminBoundaries(jurisdictions.data)?.sort() ?? [];

  return useQuery({
    // "boundary" first, so that a new facility, itself a boundary, refreshes this with the rest.
    queryKey: ["boundary", "fa", ...codes],
    enabled: Boolean(accessToken) && !jurisdictions.isLoading,
    queryFn: () => fetchBoundaryRelations(codes, accessToken!, user),
  });
}
