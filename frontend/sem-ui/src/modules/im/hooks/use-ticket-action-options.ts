import { fetchMdmsMasters, tenantId, translateOr, useAuthStore, useTranslate } from "@/shared";
import { useQuery } from "@tanstack/react-query";
import { ACTION_REASON_MASTERS, ON_HOLD_REASON_CODES, REOPEN_REASON_KEYS } from "../constants/ticket-actions";
import { searchTicketAssignees } from "../services/ticket-assignees";
import type { Incident } from "../types/incident-details";
import type { ActionForm, ReasonOption } from "../utils/ticket-actions";

interface MdmsReasonRow {
  code?: string;
  active?: boolean;
  additionalInputs?: Array<{ type?: string }>;
}

export interface AssigneeOption {
  uuid: string;
  name: string;
}

/**
 * The reason list and the employees an action's form offers. `excludeUuids` leaves people out of
 * the list, such as the vendor a ticket is being moved away from.
 */
export function useTicketActionOptions(
  form: ActionForm | undefined,
  incident: Incident,
  assigneeRoles: string[],
  excludeUuids: string[] = [],
) {
  const { t } = useTranslate();
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const list = form?.reason?.list;
  const master = list && list in ACTION_REASON_MASTERS ? ACTION_REASON_MASTERS[list as keyof typeof ACTION_REASON_MASTERS] : undefined;

  const reasonQuery = useQuery({
    queryKey: ["im-action-reasons", master],
    enabled: Boolean(accessToken && master),
    staleTime: 5 * 60_000,
    queryFn: () => fetchMdmsMasters(tenantId(), "Incident", [master!], accessToken!, user),
  });

  const roles = assigneeRoles.join(",");
  const assigneeQuery = useQuery({
    queryKey: ["im-action-assignees", incident.tenantId, roles, incident.boundaryCode],
    enabled: Boolean(accessToken && form?.pickAssignee && roles),
    queryFn: () =>
      searchTicketAssignees(
        { tenantId: incident.tenantId, roles, boundaryCodes: incident.boundaryCode },
        accessToken!,
        user,
      ),
  });

  let reasons: ReasonOption[] = [];
  if (list === "reopen") {
    reasons = REOPEN_REASON_KEYS.map((key) => ({ code: key, label: translateOr(t, key, key), wantsComment: false }));
  } else if (list === "onHold") {
    reasons = ON_HOLD_REASON_CODES.map((code) => ({ code, label: translateOr(t, code, code), wantsComment: false }));
  } else if (master) {
    reasons = ((reasonQuery.data?.[master] ?? []) as MdmsReasonRow[])
      .filter((row) => row.code && row.active !== false)
      .map((row) => ({
        code: row.code!,
        label: translateOr(t, row.code!, row.code!),
        wantsComment: row.additionalInputs?.[0]?.type === "textarea",
      }));
  }

  // micro-ui lists assignees by user name.
  const assignees: AssigneeOption[] = (assigneeQuery.data?.Employees ?? [])
    .map((employee) => employee.user)
    .filter((person): person is { uuid: string; userName?: string; name?: string } => Boolean(person?.uuid))
    .filter((person) => !excludeUuids.includes(person.uuid))
    .map((person) => ({ uuid: person.uuid, name: person.userName || person.name || person.uuid }));

  return {
    reasons,
    assignees,
    isLoading: reasonQuery.isLoading || assigneeQuery.isLoading,
  };
}
