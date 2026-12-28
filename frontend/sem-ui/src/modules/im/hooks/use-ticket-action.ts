import { translateOr, useAuthStore, useTranslate } from "@/shared";
import { toast } from "@/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateIncident } from "../services/incident";
import type { ComplaintDetailsData } from "../types/incident-details";
import { actionErrorMessage, buildActionRequest, isAlreadyActioned, type TicketAction } from "../utils/ticket-actions";

type ActionInput = Parameters<typeof buildActionRequest>[3];

/** Takes a Take Action step on a ticket, then refreshes it and the ticket lists. */
export function useTicketAction(details: ComplaintDetailsData | undefined) {
  const { t } = useTranslate();
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ action, input }: { action: TicketAction; input: ActionInput }) =>
      updateIncident(
        buildActionRequest(details!.incident, details!.workflow, action, input),
        details!.incident.tenantId,
        accessToken!,
        user,
      ),
    onSuccess: async (_response, { action }) => {
      toast.success(translateOr(t, `CS_ACTION_${action}_TEXT`, "The ticket has been updated"));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["complaint-details", details?.tenantId, details?.incidentId] }),
        queryClient.invalidateQueries({ queryKey: ["workflow-details", details?.tenantId, details?.incidentId] }),
        queryClient.invalidateQueries({ queryKey: ["im-inbox"] }),
        queryClient.invalidateQueries({ queryKey: ["im-inbox-summary"] }),
      ]);
    },
    onError: async (error) => {
      const message = actionErrorMessage(error);
      toast.error(translateOr(t, "IM_TICKET_UPDATE_FAILED", "The ticket could not be updated"), {
        description: translateOr(t, message.key, message.fallback),
      });
      // Someone else acted first: reload the ticket so its current actions replace the stale ones.
      if (isAlreadyActioned(error)) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["complaint-details", details?.tenantId, details?.incidentId] }),
          queryClient.invalidateQueries({ queryKey: ["workflow-details", details?.tenantId, details?.incidentId] }),
        ]);
      }
    },
  });
}
