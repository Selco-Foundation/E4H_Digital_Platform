import type { AuthUser } from "@/shared";
import { NO_SLA_STATUSES, UNASSIGNED_STATUS_ROLE } from "../constants/inbox";
import { SLA_OVERDUE_MARKER } from "../constants/workflow";
import type {
  InboxIncident,
  InboxItem,
  InboxRow,
  InboxSearchResponse,
  InboxStatusMapEntry,
} from "../types/inbox";

/** The SLA clock counts working days of 8 hours. */
const SLA_MS_PER_DAY = 8 * 60 * 60 * 1000;

function toDays(remainingMs: number | undefined): string {
  return remainingMs === undefined ? "-" : `${Math.ceil(remainingMs / SLA_MS_PER_DAY)}`;
}

/** An employee's own SLA: days left, or Overdue once it has run out (not a negative day count). */
function employeeSla(remainingMs: number | undefined): string {
  return remainingMs !== undefined && remainingMs < 0 ? SLA_OVERDUE_MARKER : toDays(remainingMs);
}

/** Same rules as micro-ui's useInboxData: each user sees only the SLA that is theirs to meet. */
function resolveSla(
  { businessObject, ProcessInstance }: InboxItem,
  incident: InboxIncident,
  currentUserUuid: string | undefined,
  currentUserRoles: string[],
  isEndUser: boolean,
): string {
  if ((NO_SLA_STATUSES as readonly string[]).includes(incident.applicationStatus)) {
    return "-";
  }
  if (isEndUser) {
    const total = businessObject?.totalSlaRemaining;
    return total !== undefined && total < 0 ? SLA_OVERDUE_MARKER : toDays(total);
  }

  const assigneeUuid = ProcessInstance?.assignes?.[0]?.uuid;
  if (assigneeUuid) {
    return assigneeUuid === currentUserUuid ? employeeSla(businessObject?.slaRemaining) : "-";
  }

  const owningRole = UNASSIGNED_STATUS_ROLE[incident.applicationStatus];
  return owningRole && currentUserRoles.includes(owningRole)
    ? employeeSla(businessObject?.slaRemaining)
    : "-";
}

export function combineInboxResponses(
  items: InboxItem[],
  currentUser: AuthUser | null | undefined,
): InboxRow[] {
  const currentUserUuid = currentUser?.uuid;
  const currentUserRoles = (currentUser?.roles ?? [])
    .map((role) => role.code)
    .filter((code): code is string => Boolean(code));
  const isEndUser = currentUserRoles.every((role) => role === "EMPLOYEE" || role === "COMPLAINANT");
  const isCrmUser = currentUserRoles.includes("COMPLAINT_ASSESSOR");

  return items.map((item) => {
    const incident = item.businessObject?.incident ?? {
      incidentId: "",
      incidentType: "",
      applicationStatus: "",
      tenantId: "",
    };
    return {
      incidentId: incident.incidentId,
      incidentType: incident.incidentType ?? "",
      status: incident.applicationStatus,
      sla: resolveSla(item, incident, currentUserUuid, currentUserRoles, isEndUser),
      tenantId: incident.tenantId,
      // Only CRM acts on duplicates, so only CRM sees the badge.
      potentialDuplicate: isCrmUser && Boolean(incident.isPotentialDuplicate),
    };
  });
}

export function normalizeInboxResponse(data: InboxSearchResponse) {
  return {
    total: data.totalCount ?? 0,
    items: data.items ?? [],
    statusArray: data.statusMap ?? [],
    nearingSlaCount: data.nearingSlaCount,
  };
}

export function sumStatusCounts(
  statusArray: InboxStatusMapEntry[] | undefined,
  statuses: readonly string[],
): number {
  return (statusArray ?? []).reduce(
    (sum, entry) => (statuses.includes(entry.statusid) ? sum + (entry.count ?? 0) : sum),
    0,
  );
}
