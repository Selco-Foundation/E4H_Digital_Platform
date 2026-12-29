import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "../stores/auth-store";
import { useJurisdictionStore } from "../stores/jurisdiction-store";
import { hydrateEmployeeJurisdictions } from "../utils/employee-session";

/**
 * Re-reads the signed-in employee's jurisdictions once per page load, so an administrator's change
 * shows on reload rather than at the next sign-in. A failed read keeps what login stored.
 */
export function useRefreshJurisdictions() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const setJurisdictionData = useJurisdictionStore((state) => state.setJurisdictionData);

  useQuery({
    queryKey: ["hrms-jurisdictions", user?.uuid],
    enabled: Boolean(accessToken && user?.userName),
    staleTime: Infinity,
    retry: false,
    queryFn: async () => {
      const data = await hydrateEmployeeJurisdictions(user!, accessToken!);
      // Signed out, or someone else signed in, while this was in flight: don't write them back.
      if (useAuthStore.getState().user?.uuid === user!.uuid) {
        setJurisdictionData(data);
      }
      return data;
    },
  });
}
