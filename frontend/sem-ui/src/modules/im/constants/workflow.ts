/** Sentinel stored in InboxRow.sla for an overdue ticket; translated at render time. */
export const SLA_OVERDUE_MARKER = "OVERDUE";

/** E4H statuses the home page's Resolved tile counts: resolved, and closed after resolution. */
export const RESOLVED_APPLICATION_STATUSES = ["RESOLVED", "CLOSEDAFTERRESOLUTION"] as const;
