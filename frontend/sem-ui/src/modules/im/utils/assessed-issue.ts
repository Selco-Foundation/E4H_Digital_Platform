import type { AssessedIssue, Incident } from "../types/incident-details";
import type { LocalizedText, TicketAction } from "./ticket-actions";

/** The issue type of RMS Device tickets (ServiceDefs menuPath, and the ticket's incidentType). */
export const RMS_DEVICE_TYPE = "RMS Device";

/** The only actions im-services takes an assessed issue with; any other is ASSESSED_ISSUE_NOT_ALLOWED. */
const ACTIONS_WITH_ASSESSED_ISSUE: readonly TicketAction[] = ["RESOLVE", "ASSIGN", "SPARE_PART_NEEDED", "OUT_OF_WARRANTY", "SUBMIT"];

export interface AssessedIssueRule {
  show: boolean;
  /** Set when the type can't change: it stays RMS Device. */
  typeLocked?: typeof RMS_DEVICE_TYPE;
  subTypeEditable: boolean;
}

const HIDDEN: AssessedIssueRule = { show: false, subTypeEditable: false };

/**
 * Whether an action's form shows the assessed issue, and which part can change (Q-19), checked in this
 * order: an RMS auto-generated ticket hides it; an RMS Device ticket locks the type to RMS Device;
 * another CRM-raised ticket hides it; any other ticket has both editable. Never on the Tech PoC's
 * Resolve (Q-45).
 */
export function assessedIssueRule(incident: Incident, action: TicketAction, currentState?: string): AssessedIssueRule {
  if (!ACTIONS_WITH_ASSESSED_ISSUE.includes(action)) {
    return HIDDEN;
  }
  if (action === "RESOLVE" && currentState === "RMS_DEVICE_PENDING_TECH_POC") {
    return HIDDEN;
  }
  if (incident.reporterType === "RMS") {
    return HIDDEN;
  }
  if (incident.incidentType === RMS_DEVICE_TYPE) {
    return { show: true, typeLocked: RMS_DEVICE_TYPE, subTypeEditable: true };
  }
  if (incident.reporterType === "CRM") {
    return HIDDEN;
  }
  return { show: true, subTypeEditable: true };
}

/** The ticket's current assessed issue, to pre-fill the field; nothing when none was set. */
export function currentAssessedIssue(incident: Incident): AssessedIssue | undefined {
  const { type, subType } = incident.additionalDetail?.assessedIssue ?? {};
  return type && subType ? { type, subType } : undefined;
}

/** A type without a sub-type is the only problem: blank keeps the previous value. */
export function assessedIssueProblem(value: Partial<AssessedIssue> | undefined): LocalizedText | undefined {
  return value?.type && !value.subType
    ? { key: "IM_ASSESSED_SUB_TYPE_REQUIRED", fallback: "Select the issue sub-type" }
    : undefined;
}

/** Vendor forms: Spare Part Needed, Out of Warranty, Submit, and Resolve once the ticket is with a vendor. */
const VENDOR_ACTIONS: readonly TicketAction[] = ["SPARE_PART_NEEDED", "OUT_OF_WARRANTY", "SUBMIT"];

/**
 * The question above the field: the vendor's on a vendor form, the CRM's on any other (the CRM's
 * Resolve and Assign on a new ticket, and the Tech PoC's and State SPOC's Assign).
 */
export function assessedIssuePrompt(action: TicketAction, currentState?: string): LocalizedText {
  const newTicket = (currentState ?? "").startsWith("PENDINGFORASSIGNMENT");
  const vendor = VENDOR_ACTIONS.includes(action) || (action === "RESOLVE" && !newTicket);
  return vendor
    ? { key: "IM_ASSESSED_ISSUE_PROMPT_VENDOR", fallback: "Was the problem different from what was reported? Update it here if so." }
    : { key: "IM_ASSESSED_ISSUE_PROMPT_CRM", fallback: "Was the problem different from what was reported? Select the assessed issue." };
}
