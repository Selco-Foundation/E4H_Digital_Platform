import { fetchMdmsMasters, tenantId, useAuthStore, useTranslate } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { serviceDefsForReporter, toComponentOptions, toObservationOptions } from "../utils/raise-ticket";

/**
 * The assessed issue's Type and Sub-Type lists: the CRM's issue list from Incident.ServiceDefs (no HF
 * rows), as the CRM's Raise Ticket page shows it. Sub-types are those of `type`; pass "RMS Device"
 * when the type is locked to it.
 */
export function useAssessedIssueOptions(type: string | undefined) {
  const { t } = useTranslate();
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);

  const query = useQuery({
    queryKey: ["im-assessed-issue-service-defs"],
    enabled: Boolean(accessToken),
    staleTime: 5 * 60_000,
    queryFn: () => fetchMdmsMasters(tenantId(), "Incident", ["ServiceDefs"], accessToken!, user),
  });

  const serviceDefs = serviceDefsForReporter(query.data?.ServiceDefs, false);
  return {
    types: toComponentOptions(serviceDefs, t),
    subTypes: toObservationOptions(serviceDefs, type, t),
    isLoading: query.isLoading,
  };
}
