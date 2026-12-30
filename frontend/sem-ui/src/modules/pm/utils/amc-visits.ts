import type { AmcVisitListItem, ScheduledVisit } from "../types/amc-visit";

/** The visits list's status filter, in installation-ui's order; nothing picked shows every visit. */
export const AMC_VISIT_STATUS_FILTER_CODES = ["SCHEDULED", "PENDING_APPROVAL", "APPROVED", "EXPIRED"] as const;

// "Scheduled" covers a visit waiting for its OTP and one sent back too, as installation-ui groups them.
const STATUS_GROUPS: Record<string, string[]> = {
  SCHEDULED: ["SCHEDULED", "PENDING_OTP_APPROVAL", "REJECTED"],
};

/** The backend statuses behind the picked filter codes. */
export function toAmcVisitStatusQuery(codes: string[]): string[] {
  return codes.flatMap((code) => STATUS_GROUPS[code] ?? [code]);
}

/** A facility's boundary code, stored as the code or as an object holding it; empty when missing. */
export function boundaryCode(value: string | { code?: string | null } | null | undefined): string {
  if (!value) {
    return "";
  }
  return typeof value === "string" ? value : (value.code ?? "");
}

/** One visit as the visits list shows it; a missing name shows as "-". */
export function toAmcVisitListItem(visit: ScheduledVisit): AmcVisitListItem {
  const boundary = visit.facility?.additionalDetails?.boundary;
  return {
    id: visit.id,
    facilityName: visit.facility?.facility_name || "-",
    district: boundaryCode(boundary?.district),
    block: boundaryCode(boundary?.block),
    assignedTo: visit.assignments?.[0]?.user?.name || "-",
    status: visit.status ?? "",
  };
}
