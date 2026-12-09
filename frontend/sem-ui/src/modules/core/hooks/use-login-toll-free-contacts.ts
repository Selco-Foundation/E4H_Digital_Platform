import { fetchMdmsMasters, getConfig, tenantId } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import {
  HELP_MDMS_MODULE,
  TOLL_FREE_GLOBAL_CONFIG_KEY,
  TOLL_FREE_MDMS_MASTER,
} from "../constants/help";
import { toTollFreeStates, type TollFreeState } from "../utils/help-content";

/**
 * CRM toll-free numbers for the login page, ported from micro-ui's useCrmTollFreeContacts.
 * Unlike useTollFreeContacts (Help page) this runs before login: no token is sent, and every
 * state is listed because the user's own state isn't known yet.
 *
 * Fetched only while `enabled` (the popup is open), since most users never open it.
 * Falls back to globalConfigs CRM_TOLL_FREE_CONTACTS when MDMS gives nothing usable, and
 * fails only when MDMS failed and the fallback is empty too.
 */
export function useLoginTollFreeContacts(enabled: boolean) {
  const stateTenantId = tenantId();

  return useQuery<TollFreeState[]>({
    queryKey: ["core-login-toll-free-contacts", stateTenantId],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      let rows: unknown = [];
      let mdmsError: unknown = null;
      try {
        const masters = await fetchMdmsMasters(stateTenantId, HELP_MDMS_MODULE, [
          TOLL_FREE_MDMS_MASTER,
        ]);
        rows = masters[TOLL_FREE_MDMS_MASTER];
      } catch (error) {
        mdmsError = error;
      }

      const states = toTollFreeStates(rows);
      if (states.length > 0) return states;

      const fallback = toTollFreeStates(getConfig(TOLL_FREE_GLOBAL_CONFIG_KEY));
      if (fallback.length === 0 && mdmsError) throw mdmsError;
      return fallback;
    },
  });
}
