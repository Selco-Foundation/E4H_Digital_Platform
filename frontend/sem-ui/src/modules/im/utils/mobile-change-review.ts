import { MOBILE_CHANGE_STATUS, translateOr, type MobileChangeRequestView } from "@/shared";

/**
 * Pure helpers for the CRM's mobile number change queue, ported from micro-ui's
 * MobileChangeRequests page and mobileChange/labels.js. Localization keys are micro-ui's.
 */

export const MOBILE_CHANGE_TABS = ["PENDING", "APPROVED", "REJECTED", "CANCELLED", "ALL"] as const;
export type MobileChangeTab = (typeof MOBILE_CHANGE_TABS)[number];

/** The CRM's work queue. */
export const DEFAULT_MOBILE_CHANGE_TAB: MobileChangeTab = "PENDING";
/** The backend allows at most 100. */
export const DEFAULT_MOBILE_CHANGE_PAGE_SIZE = 10;

/** A rejection must carry a reason, because the requester sees it on their profile. */
export const REJECT_COMMENT_REQUIRED = true;
export const COMMENT_MAX_LENGTH = 500;

export type MobileChangeDecision = "APPROVE" | "REJECT";

/** The status filter for a tab: none for All. */
export function statusFilterFor(tab: MobileChangeTab): string[] | undefined {
  return tab === "ALL" ? undefined : [tab];
}

/** English fallbacks for the keys whose wording depends on the tab or status. */
const TAB_LABELS: Record<MobileChangeTab, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  ALL: "All",
};

const EMPTY_TEXT: Record<MobileChangeTab, string> = {
  PENDING: "No pending requests",
  APPROVED: "No approved requests",
  REJECTED: "No rejected requests",
  CANCELLED: "No cancelled requests",
  ALL: "No requests found",
};

export function tabLabel(t: (key: string) => string, tab: MobileChangeTab): string {
  return translateOr(t, `MOBILE_CHANGE_TAB_${tab}`, TAB_LABELS[tab]);
}

export function emptyText(t: (key: string) => string, tab: MobileChangeTab): string {
  return translateOr(t, `MOBILE_CHANGE_EMPTY_${tab}`, EMPTY_TEXT[tab]);
}

export function statusLabel(t: (key: string) => string, status: string | undefined): string {
  if (!status) {
    return "-";
  }
  const fallback = TAB_LABELS[status as MobileChangeTab] ?? status;
  return translateOr(t, `MOBILE_CHANGE_STATUS_${status}`, fallback);
}

/** The last column's heading: buttons on Pending, remarks on the closed tabs, either on All. */
export function lastColumnHeading(t: (key: string) => string, tab: MobileChangeTab): string {
  if (tab === "PENDING") {
    return translateOr(t, "MOBILE_CHANGE_COL_ACTION", "Action");
  }
  if (tab === "ALL") {
    return translateOr(t, "MOBILE_CHANGE_COL_ACTION_REMARK", "Action / Remark");
  }
  return translateOr(t, "MOBILE_CHANGE_COL_REMARK", "Remark");
}

/** Fills micro-ui's `{{name}}` placeholders; unknown names stay as they are. */
export function fillPlaceholders(text: string, vars: Record<string, string | number>): string {
  return text.replace(/{{\s*(\w+)\s*}}/g, (match, name: string) =>
    vars[name] === undefined ? match : String(vars[name]),
  );
}

/** "09 Dec 2026", micro-ui's date format for this page; "-" without a date. */
export function formatRequestDate(epochMillis: number | undefined): string {
  return epochMillis
    ? new Date(epochMillis).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "-";
}

/** "+91 9845012345", as micro-ui shows numbers on this page; "-" without one. */
export function formatRequestNumber(number: string | undefined): string {
  return number ? `+91 ${number}` : "-";
}

/** Facility name, else the translated boundary, else the facility id (micro-ui's facilityOf). */
export function facilityLabel(t: (key: string) => string, request: MobileChangeRequestView): string {
  if (request.facilityName) {
    return request.facilityName;
  }
  if (request.boundaryCode) {
    return translateOr(t, `Boundary_${request.boundaryCode}`, request.boundaryCode);
  }
  return request.facilityId || "-";
}

/** Tailwind classes for a status chip, from the style guide's system colours. */
export function statusChipClass(status: string | undefined): string {
  switch (status) {
    case MOBILE_CHANGE_STATUS.PENDING:
      return "bg-warning text-warning-foreground";
    case MOBILE_CHANGE_STATUS.APPROVED:
      return "bg-chip-success text-chip-success-foreground";
    case MOBILE_CHANGE_STATUS.REJECTED:
      return "bg-destructive/10 text-destructive";
    default:
      return "bg-muted text-muted-foreground";
  }
}
