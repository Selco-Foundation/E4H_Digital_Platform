import type { AssessedIssue, Incident, IncidentWorkflow, WorkflowTimelineCheckpoint } from "../types/incident-details";
import type { VerificationDocument } from "../types/create-incident";
import { assessedIssueProblem, currentAssessedIssue } from "./assessed-issue";

/** The actions micro-ui's Ticket Summary opens a form for; any other next action is not offered. */
export const TICKET_ACTIONS = [
  "ASSIGN",
  "REASSIGN",
  "RESOLVE",
  "REJECT",
  "REOPEN",
  "REOPEN_RMS",
  "CLOSE",
  "SENDBACK",
  "OUT_OF_WARRANTY",
  "SPARE_PART_NEEDED",
  "APPROVE",
  "REVISE",
  "MARK_OUT_OF_SCOPE",
  "STATUS_UPDATE",
  "SUBMIT",
  "ON_HOLD",
  "RESUME",
  "OOS_SEND_BACK",
  "OOW_SEND_BACK",
  "ASSIGN_NEW_VENDOR",
  "OOW_SPARE_PART",
  "REQUEST_UPDATED_QUOTATION",
  "SUBMIT_UPDATED_QUOTATION",
  "DECLINE",  
] as const;

export type TicketAction = (typeof TICKET_ACTIONS)[number];

export type ReasonList = "reopen" | "reject" | "rejectOutOfScope" | "sendBack" | "outOfScope" | "onHold" | "resolvedBy";

export interface ReasonOption {
  code: string;
  /** Shown in the list, and saved on the ticket for every reason but on hold (as micro-ui). */
  label: string;
  /** The reason's MDMS row asks for a comment box. */
  wantsComment: boolean;
}

export interface LocalizedText {
  key: string;
  fallback: string;
}

export interface DocumentRule {
  label: LocalizedText;
  /** Shown under the box; none where the label already says it all. */
  hint?: LocalizedText;
  required: boolean;
  min: number;
  max: number;
  accept: string;
  pattern: RegExp;
  videoMax: number;
}

export interface ActionForm {
  action: TicketAction;
  title: LocalizedText;
  reason?: { list: ReasonList; label: LocalizedText };
  pickAssignee: boolean;
  outOfWarranty: boolean;
  sparePart: boolean;
  /** The vendor's Resolve: issue observed and resolution provided. */
  vendorResolve: boolean;
  /** Out of Warranty after a spare part, and a revised quotation: the two costs only. */
  costsOnly: boolean;
  /** "Assign" on an out of scope ticket explains its 50-character comment. */
  assignOutOfScopeHint: boolean;
  /** Set when the comment box has its own limit and shows a counter. */
  commentMax?: number;
  /** Set when the comment must also be at least this long; `commentLengthError` then says the range. */
  commentMin?: number;
  commentLengthError?: LocalizedText;
  /** The comment box's label when it isn't "Comments", such as a reason. */
  commentLabel?: LocalizedText;
  documents: DocumentRule;
  submitLabel: LocalizedText;
}

export interface ActionValues {
  reason?: ReasonOption;
  assigneeUuid?: string;
  comments: string;
  /** Finished files in the document box. */
  documentCount: number;
  /** Finished files in the video box. */
  videoCount: number;
  oow: OutOfWarrantyAnswers;
  spc: SparePartAnswers;
  resolve: ResolveAnswers;
  /** Optional: blank keeps the ticket's current assessed issue. */
  assessedIssue?: AssessedIssue;
}

export interface ResolveAnswers {
  issueObserved: string;
  resolutionProvided: string;
}

/** Out of Warranty and Submit; the costs are kept as typed and sent as numbers. */
export interface OutOfWarrantyAnswers {
  issueObserved: string;
  fixRequired: string;
  componentCost: string;
  transportCost: string;
}

export interface SparePartAnswers {
  issueObserved: string;
  sparePartToReplace: string;
}

/** English names for when the CS_ACTION_* keys aren't loaded, worded as the reference screens. */
const ACTION_NAMES: Record<TicketAction, string> = {
  ASSIGN: "Assign",
  REASSIGN: "Reassign",
  REJECT: "Reject",
  REOPEN: "Reopen",
  REOPEN_RMS: "Reopen",
  RESOLVE: "Resolve",
  CLOSE: "Close Ticket",
  SENDBACK: "Send Back",
  OUT_OF_WARRANTY: "Out of Warranty",
  APPROVE: "Approve",
  REVISE: "Revise",
  MARK_OUT_OF_SCOPE: "Out of Scope",
  STATUS_UPDATE: "Status Update",
  SUBMIT: "Submit Quotation",
  ON_HOLD: "On Hold",
  RESUME: "Resume",
  SPARE_PART_NEEDED: "Spare-Part Change",
  OOS_SEND_BACK : "Not out of scope - send back to vendor",
  OOW_SEND_BACK : "Not out of warranty - send back to vendor",
  ASSIGN_NEW_VENDOR : "Assign to another vendor",
  OOW_SPARE_PART : "Out of Warranty",
  REQUEST_UPDATED_QUOTATION : "Request for Updated Quotation",
  SUBMIT_UPDATED_QUOTATION : "Submit Revision",
  DECLINE : "Decline"
};

/** Where the State SPOC's Assign hands an approved out of warranty ticket to the vendor to fix. */
const ASSIGN_FOR_RESOLUTION_STATES = ["PENDING_ASSIGNMENT_OUT_OF_WARRANTY", "OUT_OF_WARRANTY_ON_HOLD"];
const SPOC_QUOTATION_REVIEW = "PENDING_SPOC_QUOTATION_REVIEW";

/**
 * The drop-up's label for an action, as micro-ui's Menu names it. Assign says what it does where
 * that differs: back to the same vendor from out of scope, or to the vendor to fix an approved out
 * of warranty ticket.
 */
export function actionMenuLabel(action: TicketAction, currentState?: string): LocalizedText {
  if (action === "ASSIGN" && currentState === OPEN_STATES.outOfScope) {
    return { key: "IM_ACTION_ASSIGN_BACK_TO_VENDOR", fallback: "Issue fixed - assign back to vendor" };
  }
  if (
    action === "ASSIGN" &&
    currentState &&
    (ASSIGN_FOR_RESOLUTION_STATES.includes(currentState) || currentState.startsWith(SPOC_QUOTATION_REVIEW))
  ) {
    return { key: "IM_ACTION_ASSIGN_FOR_RESOLUTION", fallback: "Assign to Vendor for Resolution" };
  }
  return { key: `CS_ACTION_${action}`, fallback: ACTION_NAMES[action] };
}

/** The send-backs, each allowed a few times per vendor (im-services reports used / limit). */
export const LIMITED_SEND_BACKS = ["OOS_SEND_BACK", "OOW_SEND_BACK"] as const;

/** The allowance per vendor when the server doesn't say (MDMS ActionLimits' default). */
const DEFAULT_SEND_BACK_LIMIT = 3;

export interface Usage {
  used: number;
  limit: number;
}

export type ActionUsageMap = Partial<Record<TicketAction, Usage>>;

/** Revise is capped by the workflow itself: a state per round, and no Revise after the third. */
const REVISION_LIMIT = 3;

/**
 * The used / limit of each limited action offered: as the server sent it, and for Revise from the
 * review round in the ticket's state.
 */
export function actionUsage(
  nextActions: Array<{ action: string; used?: number; limit?: number }>,
  currentState?: string,
): ActionUsageMap {
  const usage: ActionUsageMap = {};
  for (const next of nextActions) {
    if (next.limit !== undefined && (TICKET_ACTIONS as readonly string[]).includes(next.action)) {
      usage[next.action as TicketAction] = { used: next.used ?? 0, limit: next.limit };
    }
  }
  const review = currentState?.match(/^OUT_OF_WARRANTY_PENDING_TECH_POC(?:_ROUND_(\d+))?$/);
  if (review && nextActions.some((next) => next.action === "REVISE")) {
    usage.REVISE ??= { used: Number(review[1] ?? 1) - 1, limit: REVISION_LIMIT };
  }
  return usage;
}

/** Which send-back the reviewer at this state has, if any. */
function sendBackFor(currentState: string | undefined): (typeof LIMITED_SEND_BACKS)[number] | undefined {
  if (currentState === OPEN_STATES.outOfScope) return "OOS_SEND_BACK";
  if (currentState?.startsWith("OUT_OF_WARRANTY_PENDING_TECH_POC")) return "OOW_SEND_BACK";
  return undefined;
}

/**
 * Send-backs used against the current vendor at this review, for the details card. The server
 * stops offering a send-back once it's used up, so without its count this falls back to counting
 * them in the history since the ticket last went to a new vendor.
 */
export function sendBacksUsed(
  currentState: string | undefined,
  nextActions: Array<{ action: string; used?: number; limit?: number }>,
  history: Array<{ action?: string }>,
): Usage | undefined {
  const sendBack = sendBackFor(currentState);
  if (!sendBack) {
    return undefined;
  }
  const offered = actionUsage(nextActions)[sendBack];
  if (offered) {
    return offered;
  }
  // History is newest first; the allowance starts again with each new vendor.
  const newVendorAt = history.findIndex((step) => step.action === "ASSIGN_NEW_VENDOR");
  const sinceNewVendor = newVendorAt === -1 ? history : history.slice(0, newVendorAt);
  return { used: sinceNewVendor.filter((step) => step.action === sendBack).length, limit: DEFAULT_SEND_BACK_LIMIT };
}

/** The vendor who last marked the ticket out of scope: Assign to another vendor must pick someone else. */
export function outOfScopeVendorUuid(history: Array<{ action?: string; assigner?: { uuid?: string } }>): string | undefined {
  return history.find((step) => step.action === "MARK_OUT_OF_SCOPE")?.assigner?.uuid;
}

const OPEN_STATES = {
  rmsAssignment: "PENDINGFORASSIGNMENT_RMS_DEVICE",
  rmsTechPoc: "RMS_DEVICE_PENDING_TECH_POC",
  outOfScope: "OUT_OF_SCOPE",
  crmAssignment: "PENDINGFORASSIGNMENT",
};

/** The states a vendor resolves from, where RESOLVE opens the vendor's Resolve form. */
const VENDOR_RESOLUTION_STATES = [
  "PENDINGRESOLUTION",
  "PENDING_RESOLUTION_SENT_BACK",
  "PENDING_RESOLUTION_OUT_OF_SCOPE",
  "PENDING_RESOLUTION_SPARE_PART_NEEDED",
  "PENDING_RESOLUTION_OUT_OF_WARRANTY",
  "RMS_DEVICE_PENDINGRESOLUTION",
];

const isVendorResolution = (action: TicketAction, currentState?: string) =>
  action === "RESOLVE" && VENDOR_RESOLUTION_STATES.includes(currentState ?? "");

const PDF = { accept: ".pdf", pattern: /pdf$/i };
const PHOTOS = { accept: ".jpg,.jpeg,.png", pattern: /(jpe?g|png)$/i };
const REPORTS = { accept: ".pdf,.xlsx,.docx,.doc,.jpeg,.jpg,.png", pattern: /(pdf|jpe?g|png|msword|document|sheet|docx?|xlsx)$/i };
const PDF_OR_PHOTOS = { accept: ".pdf,.jpg,.jpeg,.png", pattern: /(pdf|jpe?g|png)$/i };
const UPLOAD_FILES = { key: "IM_UPLOAD_FILES", fallback: "Upload Files" };
/** R-11's standard limits: up to 5 photos or PDFs, and up to 2 videos in their own box. */
const STANDARD_ATTACHMENTS = { max: 5, videoMax: 2, ...PDF_OR_PHOTOS };

/** The ticket's open workflow actions this user can take, as micro-ui lists them under Take Action. */
export function listTicketActions(
  nextActions: Array<{ action: string; roles?: unknown }>,
  incident: Incident,
  userRoles: string[],
): TicketAction[] {
  if (incident.applicationStatus === "CLOSEDAFTERRESOLUTION") {
    return [];
  }
  // A rejected or resolved RMS Device ticket can only be reopened, and through REOPEN_RMS.
  const rmsToReopen =
    incident.incidentType?.toUpperCase() === "RMS DEVICE" &&
    ["REJECTED", "RESOLVED"].includes(incident.applicationStatus);

  return nextActions
    .filter((next) => (rmsToReopen ? next.action === "REOPEN_RMS" : next.action !== "REOPEN_RMS"))
    .filter((next) => {
      const roles = Array.isArray(next.roles)
        ? (next.roles as string[])
        : typeof next.roles === "string" && next.roles
          ? next.roles.split(",")
          : [];
      return !roles.length || roles.some((role) => userRoles.includes(role));
    })
    .map((next) => next.action)
    .filter((action): action is TicketAction => (TICKET_ACTIONS as readonly string[]).includes(action));
}

/** What the action's form asks for, following micro-ui's ComplaintDetailsModal. */
export function getActionForm(action: TicketAction, currentState?: string): ActionForm {
  const isRmsAssignment = action === "ASSIGN" && currentState === OPEN_STATES.rmsAssignment;
  const isTechPocResolution = action === "RESOLVE" && currentState === OPEN_STATES.rmsTechPoc;
  const isRejectOutOfScope = action === "REJECT" && currentState === OPEN_STATES.outOfScope;
  const isCrmAssignment = action === "RESOLVE" && currentState === OPEN_STATES.crmAssignment;
  const isVendorResolve = isVendorResolution(action, currentState);

  const reasons: Partial<Record<TicketAction, { list: ReasonList; label: LocalizedText }>> = {
    REOPEN: { list: "reopen", label: { key: "CS_REOPEN_COMPLAINT", fallback: "Reason" } },
    REOPEN_RMS: { list: "reopen", label: { key: "CS_REOPEN_COMPLAINT", fallback: "Reason" } },
    REJECT: {
      list: isRejectOutOfScope ? "rejectOutOfScope" : "reject",
      label: { key: "CS_DECLINE_COMPLAINT", fallback: "Reason" },
    },
    SENDBACK: { list: "sendBack", label: { key: "CS_SENDBACK_COMPLAINT", fallback: "Reason" } },
    MARK_OUT_OF_SCOPE: { list: "outOfScope", label: { key: "CS_MARK_OUT_OF_SCOPE_COMPLAINT", fallback: "Reason" } },
    ON_HOLD: { list: "onHold", label: { key: "CS_ON_HOLD_REASON", fallback: "Reason" } },
    // Only the CRM's Resolve asks who resolved it.
    ...(isCrmAssignment ? { RESOLVE: { list: "resolvedBy" as const, label: { key: "IM_RESOLVED_BY", fallback: "Resolved By" } } } : {}),
  };

  let documents: DocumentRule;
  if (action === "OUT_OF_WARRANTY" || action === "SUBMIT" || action === "OOW_SPARE_PART" || action === "SUBMIT_UPDATED_QUOTATION") {
    documents = {
      label: { key: "CS_ACTION_QUOTATION_DOCUMENT", fallback: "Quotation Document" },
      hint: { key: "CS_OOW_FILE_DESC", fallback: "Upload the quotation as a PDF, up to 5 MB" },
      required: true,
      min: 1,
      max: 5,
      videoMax: 0,
      ...PDF,
    };
  } else if (action === "SPARE_PART_NEEDED") {
    // Photos or videos of the faulty part, no PDF; one file of either kind is enough.
    documents = {
      label: { key: "IM_FAULTY_PART_MEDIA", fallback: "Photos or videos of the faulty part" },
      hint: { key: "IM_FAULTY_PART_MEDIA_PROMPT", fallback: "Add a photo or video of the faulty part." },
      required: true,
      min: 1,
      max: 5,
      videoMax: 2,
      ...PHOTOS,
    };
  } else if (isCrmAssignment) {
    documents = {
      label: { key: "IM_PROOF_OF_RESOLUTION", fallback: "Proof of resolution" },
      hint: { key: "IM_FILE_LIMIT", fallback: "Only .jpg, .jpeg, .png and .pdf files. 5 MB max file size." },
      required: true,
      min: 1,
      ...STANDARD_ATTACHMENTS,
    };
  } else if (isTechPocResolution) {
    // The Tech PoC's Resolve: at least one photo, PDF or video, as the server checks.
    documents = {
      label: UPLOAD_FILES,
      hint: { key: "IM_FILE_LIMIT", fallback: "Only .jpg, .jpeg, .png and .pdf files. 5 MB max file size." },
      required: true,
      min: 1,
      ...STANDARD_ATTACHMENTS,
    };
  } else if (isVendorResolve) {
    documents = {
      label: { key: "IM_PROOF_WITH_SIGNATURE", fallback: "Proof showing the facility representative's signature" },
      hint: { key: "IM_FILE_LIMIT", fallback: "Only .jpg, .jpeg, .png and .pdf files. 5 MB max file size." },
      required: true,
      min: 1,
      ...STANDARD_ATTACHMENTS,
    };
  } else if (action === "RESOLVE") {
    documents = {
      label: UPLOAD_FILES,
      hint: { key: "RESOLVE_RESOLUTION_REPORT", fallback: "Upload the resolution report" },
      required: true,
      min: 1,
      max: 5,
      videoMax: 2,
      ...REPORTS,
    };
  } else {
    const needsOne = action === "STATUS_UPDATE" || action === "ON_HOLD";
    const hint =
      action === "ON_HOLD"
        ? { key: "CS_ON_HOLD_FILE_DESC", fallback: "Upload a supporting document, up to 5 MB" }
        : action === "RESUME"
          ? { key: "CS_RESUME_FILE_DESC", fallback: "Upload a supporting document, up to 5 MB" }
          : // Its own key: the shared CS_FILE_LIMIT text says only .jpg and .pdf, but PNG is taken too.
            { key: "IM_FILE_LIMIT", fallback: "Only .jpg, .jpeg, .png and .pdf files. 5 MB max file size." };
    documents = {
      // The Tech PoC's Decline takes an optional supporting document.
      label: action === "DECLINE" ? { key: "IM_SUPPORTING_DOCUMENT", fallback: "Supporting document" } : UPLOAD_FILES,
      hint,
      required: needsOne,
      min: needsOne ? 1 : 0,
      ...STANDARD_ATTACHMENTS,
      // Rejecting an out of scope ticket takes fewer files.
      ...(isRejectOutOfScope ? { max: 3, videoMax: 1 } : {}),
    };
  }

  const isSendBack = (LIMITED_SEND_BACKS as readonly string[]).includes(action);
  // From out of scope, Assign goes back to the same vendor: the server sets them, so no picker.
  const isAssignBack = action === "ASSIGN" && currentState === OPEN_STATES.outOfScope;

  return {
    action,
    // The dialog is titled as the menu item that opened it.
    title: actionMenuLabel(action, currentState),
    reason: reasons[action],
    pickAssignee:
      ((action === "ASSIGN" || action === "REASSIGN") && !isRmsAssignment && !isAssignBack) ||
      action === "ASSIGN_NEW_VENDOR",
    outOfWarranty: action === "OUT_OF_WARRANTY" || action === "SUBMIT",
    sparePart: action === "SPARE_PART_NEEDED",
    vendorResolve: isVendorResolve,
    costsOnly: action === "OOW_SPARE_PART" || action === "SUBMIT_UPDATED_QUOTATION",
    assignOutOfScopeHint: action === "ASSIGN" && currentState === OPEN_STATES.outOfScope,
    commentMax: isCrmAssignment || action === "OOW_SPARE_PART" || isTechPocResolution || action === "DECLINE" || isSendBack ? 500 : undefined,
    // The Tech PoC's Resolve, Decline and the send-backs need 10 to 500 characters; Decline's comment is its reason,
    // a send-back's says why the ticket goes back to the vendor.
    ...(isTechPocResolution || action === "DECLINE" || isSendBack ? { commentMin: 10, commentLengthError: TEXT_LENGTH_10_500 } : {}),
    ...(action === "DECLINE" ? { commentLabel: { key: "IM_DECLINE_REASON", fallback: "Reason for declining" } } : {}),
    documents,
    submitLabel:
      isCrmAssignment || action === "DECLINE"
        ? actionMenuLabel(action)
        : isVendorResolve
          ? { key: "IM_SUBMIT_RESOLVE", fallback: "Resolve" }
          : action === "SPARE_PART_NEEDED"
            ? { key: "IM_SUBMIT_SPARE_PART_CHANGE", fallback: "Spare Part Change" }
            : action === "OUT_OF_WARRANTY" || action === "OOW_SPARE_PART"
              ? { key: "IM_SUBMIT_OUT_OF_WARRANTY", fallback: "Out of Warranty" }
              : { key: "IM_SUBMIT", fallback: "Submit" },
  };
}

/**
 * Whether the comment box shows, and whether it must be filled (its label gets a *), for the reason
 * picked so far and the ticket's current status.
 */
export function commentRule(form: ActionForm, reason?: ReasonOption, currentState?: string) {
  const { action } = form;
  const reasonWantsComment = Boolean(reason?.wantsComment);
  // The vendor's Resolve has no comment box: its two answers take its place.
  if (form.vendorResolve) {
    return { show: false, required: false };
  }
  const show =
    !["SENDBACK", "OUT_OF_WARRANTY", "SPARE_PART_NEEDED", "SUBMIT", "SUBMIT_UPDATED_QUOTATION"].includes(action) ||
    ((action === "SENDBACK" || action === "MARK_OUT_OF_SCOPE") && reasonWantsComment);
  const required =
    (["SENDBACK", "REJECT", "MARK_OUT_OF_SCOPE"].includes(action) && reasonWantsComment) ||
    // The CRM's Resolve leaves the comment optional.
    (action === "RESOLVE" && currentState !== OPEN_STATES.crmAssignment) ||
    ["REVISE", "STATUS_UPDATE"].includes(action) ||
    // Reopen asks for a comment as well as the reason (the Figma's Reopen frame; micro-ui leaves it optional).
    action === "REOPEN" ||
    action === "REOPEN_RMS" ||
    (action === "ON_HOLD" && reason?.code === "ON_HOLD_REASON_OTHER") ||
    // validateAction asks these for a minimum length, so they can't be left empty either.
    (action === "ASSIGN" && currentState === OPEN_STATES.outOfScope) ||
    (action === "RESOLVE" && currentState === OPEN_STATES.rmsTechPoc) ||
    // The decline reason is the comment.
    action === "DECLINE" ||
    (LIMITED_SEND_BACKS as readonly string[]).includes(action);
  return { show, required };
}

const reasonMissing: Partial<Record<TicketAction, LocalizedText>> = {
  REJECT: { key: "CS_MANDATORY_DECLINE_REASON", fallback: "Please select a reason" },
  SENDBACK: { key: "CS_MANDATORY_SENDBACK_REASON", fallback: "Please select a reason" },
  MARK_OUT_OF_SCOPE: { key: "CS_MANDATORY_OUT_OF_SCOPE_REASON", fallback: "Please select a reason" },
  ON_HOLD: { key: "CS_MANDATORY_ON_HOLD_REASON", fallback: "Please select a reason" },
  REOPEN: { key: "CS_REOPEN_REASON_MANDATORY", fallback: "Please select a reason" },
  REOPEN_RMS: { key: "CS_REOPEN_REASON_MANDATORY", fallback: "Please select a reason" },
  RESOLVE: { key: "IM_RESOLVED_BY_MANDATORY", fallback: "Select who resolved the issue" },
};

/** Outside min..max once trimmed, so spaces alone don't count toward the minimum. */
const outOfLength = (value: string, min: number, max: number) => {
  const length = value.trim().length;
  return length < min || length > max;
};
const TEXT_LENGTH_10_500: LocalizedText = { key: "IM_TEXT_LENGTH_10_500", fallback: "Enter 10 to 500 characters" };
const COST_INVALID: LocalizedText = { key: "IM_COST_INVALID", fallback: "Enter a whole rupee amount greater than 0" };
/** micro-ui's cap on its single solution cost, kept for the total of the two costs: ₹1 crore. */
export const MAX_TOTAL_COST = 10_000_000;
export const TOTAL_COST_TOO_HIGH: LocalizedText = {
  key: "IM_TOTAL_COST_TOO_HIGH",
  fallback: "The total cost can't be more than ₹1,00,00,000",
};

/** A cost as a whole number of rupees, at least 1; nothing for blank, 0, negative, decimal or non-numeric text. */
export function parseCost(value: string): number | undefined {
  const text = value.trim();
  if (!/^\d+$/.test(text)) {
    return undefined;
  }
  const amount = Number(text);
  return amount >= 1 && Number.isSafeInteger(amount) ? amount : undefined;
}

/** The read-only total: the two costs added, or nothing until both are valid whole rupee amounts. */
export function costTotal(componentCost: string, transportCost: string): number | undefined {
  const component = parseCost(componentCost);
  const transport = parseCost(transportCost);
  return component === undefined || transport === undefined ? undefined : component + transport;
}

/** The first problem with the form, in micro-ui's order, or nothing when it can be sent. */
export function validateAction(form: ActionForm, values: ActionValues, currentState?: string): LocalizedText | undefined {
  const { action } = form;
  const comments = values.comments.trim();
  const { required: commentsRequired } = commentRule(form, values.reason, currentState);
  const isRejectOutOfScope = action === "REJECT" && currentState === OPEN_STATES.outOfScope;
  const isAssignOutOfScope = action === "ASSIGN" && currentState === OPEN_STATES.outOfScope;
  const isCrmResolution = action === "RESOLVE" && currentState === OPEN_STATES.crmAssignment;
  const { oow, spc, resolve } = values;
  const count = values.documentCount;
  const asksCosts = form.outOfWarranty || form.costsOnly;

  const checks: Array<[boolean, LocalizedText]> = [
    [Boolean(form.reason) && !values.reason, reasonMissing[action] ?? { key: "CS_MANDATORY_REASON", fallback: "Please select a reason" }],
    [commentsRequired && !comments, { key: "CS_MANDATORY_COMMENTS", fallback: "Please enter comments" }],
    [action === "ON_HOLD" && values.comments.length > 500, { key: "CS_ON_HOLD_COMMENT_LENGTH_LIMIT_EXCEED", fallback: "Comments can't be longer than 500 characters" }],
    [(isCrmResolution || action === "OOW_SPARE_PART") && values.comments.length > 500, { key: "IM_COMMENT_MAX_500", fallback: "Comments can't be longer than 500 characters" }],
    // A comment with its own length range, counted trimmed as the server counts it.
    [
      form.commentMin !== undefined && (comments.length < form.commentMin || comments.length > (form.commentMax ?? Infinity)),
      form.commentLengthError ?? { key: "CS_MANDATORY_COMMENTS", fallback: "Please enter comments" },
    ],
    [values.comments.length > 1000, { key: "CS_COMMENT_LENGTH_LIMIT_EXCEED", fallback: "Comments can't be longer than 1000 characters" }],
    [form.pickAssignee && !values.assigneeUuid, { key: "CS_ASSIGNEE_MANDATORY", fallback: "Please select an employee" }],
    [form.vendorResolve && outOfLength(resolve.issueObserved, 10, 500), TEXT_LENGTH_10_500],
    [form.vendorResolve && outOfLength(resolve.resolutionProvided, 10, 500), TEXT_LENGTH_10_500],
    [Boolean(assessedIssueProblem(values.assessedIssue)), assessedIssueProblem(values.assessedIssue)!],
    [form.sparePart && outOfLength(spc.issueObserved, 10, 500), TEXT_LENGTH_10_500],
    [form.sparePart && outOfLength(spc.sparePartToReplace, 5, 100), { key: "IM_SPARE_PART_LENGTH", fallback: "Enter the spare part in 5 to 100 characters" }],
    [form.outOfWarranty && outOfLength(oow.issueObserved, 10, 500), TEXT_LENGTH_10_500],
    [form.outOfWarranty && outOfLength(oow.fixRequired, 10, 500), TEXT_LENGTH_10_500],
    [asksCosts && parseCost(oow.componentCost) === undefined, COST_INVALID],
    [asksCosts && parseCost(oow.transportCost) === undefined, COST_INVALID],
    [asksCosts && (costTotal(oow.componentCost, oow.transportCost) ?? 0) > MAX_TOTAL_COST, TOTAL_COST_TOO_HIGH],
    [isRejectOutOfScope && Boolean(comments) && comments.length < 50, { key: "REJECT_OOS_TICKET_COMMENT_MANDATORY", fallback: "Comments must be at least 50 characters" }],
    [isAssignOutOfScope && comments.length < 50, { key: "ASSIGN_OOS_TICKET_COMMENT_MANDATORY", fallback: "Comments must be at least 50 characters" }],
    [asksCosts && count === 0, { key: "IM_QUOTATION_REQUIRED", fallback: "Upload the quotation" }],
    // A video alone still counts as the required file, as before.
    [form.documents.required && form.documents.min === 1 && count + values.videoCount === 0, { key: "CS_MANDATORY_FILE_UPLOAD", fallback: "Please upload a document" }],
    [action === "STATUS_UPDATE" && count > form.documents.max, { key: "OOW_STATUS_UPDATE_MAX_FILE_ERROR", fallback: "You can upload up to 5 files" }],
    [isRejectOutOfScope && count > form.documents.max, { key: "REJECT_OOS_TICKET_MAX_FILE_ERROR", fallback: "You can upload up to 3 files" }],
    [values.videoCount > form.documents.videoMax, { key: "IM_VIDEOS_TOO_MANY", fallback: `You can upload up to ${form.documents.videoMax} videos` }],
    [action === "REVISE" && comments.length < 50, { key: "CS_REVISE_ACTION_COMMENT_LENGTH", fallback: "Comments must be at least 50 characters" }],
  ];

  return checks.find(([failed]) => failed)?.[1];
}

/** A failed _update as axios hands it over: the HTTP status and DIGIT's Errors body. */
interface ActionFailure {
  response?: { status?: number; data?: { Errors?: Array<{ code?: string; message?: string }> } };
}

/** True when the backend refused the action because someone else acted on the ticket first (HTTP 409). */
export function isAlreadyActioned(error: unknown): boolean {
  return (error as ActionFailure | undefined)?.response?.status === 409;
}

/**
 * What to tell the user when an action fails. A 409 means someone else acted on the ticket first;
 * anything else shows the backend's error code as a key, with its message as the fallback.
 */
export function actionErrorMessage(error: unknown): LocalizedText {
  if (isAlreadyActioned(error)) {
    return {
      key: "IM_TICKET_ALREADY_ACTIONED",
      fallback: "This ticket was already actioned, reassigned or closed by someone else. The page has been refreshed.",
    };
  }
  const first = (error as ActionFailure | undefined)?.response?.data?.Errors?.[0];
  return {
    key: first?.code || "CS_COMMON_SOMETHING_WENT_WRONG",
    fallback: first?.message || "Something went wrong. Please try again.",
  };
}

/**
 * The costs to start an updated quotation from: the latest updated quotation, else the latest out
 * of warranty answer that has costs. Empty when there is neither.
 */
export function previousQuotationCosts(incident: Incident): Pick<OutOfWarrantyAnswers, "componentCost" | "transportCost"> {
  const detail = incident.additionalDetail;
  const withCosts = (list: unknown[] | undefined) =>
    ((list ?? []) as Array<{ componentCost?: unknown; transportCost?: unknown }>).filter(
      (entry) => entry && (entry.componentCost != null || entry.transportCost != null),
    );
  const last = withCosts(detail?.quotationRevisions).at(-1) ?? withCosts(detail?.oowResponses).at(-1);
  const text = (value: unknown) => (value == null ? "" : String(value));
  return { componentCost: text(last?.componentCost), transportCost: text(last?.transportCost) };
}

/** Answers saved last time, so Submit (a revised quotation) starts from the previous one. */
export function previousOutOfWarrantyAnswers(incident: Incident): OutOfWarrantyAnswers | undefined {
  // im-services keeps the costs as numbers; an entry in the old shape (oowIssue...) leaves the form blank.
  const last = (incident.additionalDetail?.oowResponses ?? []).at(-1) as Record<string, unknown> | undefined;
  if (!last) {
    return undefined;
  }
  const text = (value: unknown) => (value == null ? "" : String(value));
  return {
    issueObserved: text(last.issueObserved),
    fixRequired: text(last.fixRequired),
    componentCost: text(last.componentCost),
    transportCost: text(last.transportCost),
  };
}

/** What the vendor sent with their last Spare-Part Change, shown again on Out of Warranty after it. */
export interface SparePartSubmission {
  issueObserved: string;
  sparePartToReplace: string;
  images: string[];
  videos: NonNullable<NonNullable<WorkflowTimelineCheckpoint["thumbnailsToShow"]>["videos"]>;
}

/**
 * The last Spare-Part Change: its answers from the ticket's latest spcResponses entry (an entry in the
 * old shape gives none), and its photos and videos from the latest such step (the timeline is newest first).
 */
export function lastSparePartSubmission(
  incident: Incident,
  timeline: WorkflowTimelineCheckpoint[],
): SparePartSubmission | undefined {
  const step = timeline.find((checkpoint) => checkpoint.performedAction === "SPARE_PART_NEEDED");
  if (!step) {
    return undefined;
  }
  const last = (incident.additionalDetail?.spcResponses ?? []).at(-1) as Record<string, unknown> | undefined;
  const text = (value: unknown) => (value == null ? "" : String(value));
  return {
    issueObserved: text(last?.issueObserved),
    sparePartToReplace: text(last?.sparePartToReplace),
    images: step.thumbnailsToShow?.fullImage ?? [],
    videos: step.thumbnailsToShow?.videos ?? [],
  };
}

interface AssigneeContext {
  picked?: string;
  selfUuid?: string;
  /** Whoever the ticket is with now (the latest process instance's first assignee). */
  currentOwnerUuid?: string;
  /** The vendor who marked it out of warranty. */
  outOfWarrantyVendorUuid?: string;
}

/** Who the ticket goes to, as micro-ui decides it for each action. */
export function resolveAssignee(action: TicketAction, context: AssigneeContext): string | undefined {
  if (action === "SPARE_PART_NEEDED" || action === "STATUS_UPDATE" || action === "ON_HOLD") {
    return context.currentOwnerUuid;
  }
  if (action === "REVISE" || action === "REQUEST_UPDATED_QUOTATION") {
    return context.outOfWarrantyVendorUuid;
  }
  if (action === "REJECT") {
    return context.selfUuid;
  }
  return context.picked;
}

interface ActionInput {
  assigneeUuid?: string;
  comments: string;
  documents: VerificationDocument[];
  reason?: ReasonOption;
  oow?: OutOfWarrantyAnswers;
  spc?: SparePartAnswers;
  resolve?: ResolveAnswers;
  assessedIssue?: AssessedIssue;
}

/**
 * The assessed issue to send: only a complete one that differs from the ticket's current value.
 * im-services logs every one it gets as a change, so a pre-filled value left as it was is not sent.
 */
function changedAssessedIssue(incident: Incident, picked: AssessedIssue | undefined): AssessedIssue | undefined {
  if (!picked?.type || !picked.subType) {
    return undefined;
  }
  const current = currentAssessedIssue(incident);
  return current?.type === picked.type && current.subType === picked.subType ? undefined : picked;
}

/** The value micro-ui saves for the action's reason or answers, and where it saves it. */
function savedReason(action: TicketAction, input: ActionInput): [keyof NonNullable<Incident["additionalDetail"]>, unknown] | undefined {
  const { reason } = input;
  switch (action) {
    case "REOPEN":
    case "REOPEN_RMS":
      return reason ? ["reopenreason", reason.label] : undefined;
    case "REJECT":
      return reason ? ["rejectReason", reason.label] : undefined;
    case "SENDBACK":
      return reason ? ["sendBackReason", { reason: reason.label }] : undefined;
    case "MARK_OUT_OF_SCOPE":
      return reason ? ["outOfScopeReason", reason.label] : undefined;
    case "ON_HOLD":
      return reason ? ["onHoldReason", { reason: reason.code }] : undefined;
    default:
      return undefined;
  }
}

/** The _update body for an action, as micro-ui's Complaint.assign builds it. */
export function buildActionRequest(
  incident: Incident,
  workflow: IncidentWorkflow,
  action: TicketAction,
  input: ActionInput,
) {
  const saved = savedReason(action, input);
  const additionalDetail = { ...incident.additionalDetail };
  const nextWorkflow: Record<string, unknown> = {
    ...workflow,
    action,
    assignes: input.assigneeUuid ? [input.assigneeUuid] : null,
    comments: input.comments.trim(),
    verificationDocuments: input.documents,
    // This action's own answers only (im-services reads them here), never the loaded workflow's.
    additionalDetail: undefined,
  };
  const assessedIssue = changedAssessedIssue(incident, input.assessedIssue);
  if (assessedIssue) {
    nextWorkflow.additionalDetail = { assessedIssue };
  }
  // The CRM's Resolve: im-services takes the MDMS Incident.ResolvedBy code here.
  if (action === "RESOLVE" && input.reason) {
    nextWorkflow.additionalDetail = { ...(nextWorkflow.additionalDetail as object | undefined), resolvedBy: input.reason.code };
  }
  // The vendor's Resolve: im-services takes the issue observed and the resolution provided here.
  if (action === "RESOLVE" && input.resolve) {
    nextWorkflow.additionalDetail = {
      ...(nextWorkflow.additionalDetail as object | undefined),
      issueObserved: input.resolve.issueObserved.trim(),
      resolutionProvided: input.resolve.resolutionProvided.trim(),
    };
  }
  // Spare-Part Change: im-services takes the answers here and keeps them in spcResponses itself.
  if (action === "SPARE_PART_NEEDED" && input.spc) {
    nextWorkflow.additionalDetail = {
      ...(nextWorkflow.additionalDetail as object | undefined),
      issueObserved: input.spc.issueObserved.trim(),
      sparePartToReplace: input.spc.sparePartToReplace.trim(),
    };
  }
  // Out of Warranty and Submit: im-services takes the answers here, the costs as numbers, and keeps them in
  // oowResponses itself. The total is not sent.
  if ((action === "OUT_OF_WARRANTY" || action === "SUBMIT") && input.oow) {
    nextWorkflow.additionalDetail = {
      ...(nextWorkflow.additionalDetail as object | undefined),
      issueObserved: input.oow.issueObserved.trim(),
      fixRequired: input.oow.fixRequired.trim(),
      componentCost: parseCost(input.oow.componentCost),
      transportCost: parseCost(input.oow.transportCost),
    };
  }
  // Out of Warranty after a spare part, and a revised quotation: the costs only, as numbers.
  if ((action === "OOW_SPARE_PART" || action === "SUBMIT_UPDATED_QUOTATION") && input.oow) {
    nextWorkflow.additionalDetail = {
      ...(nextWorkflow.additionalDetail as object | undefined),
      componentCost: parseCost(input.oow.componentCost),
      transportCost: parseCost(input.oow.transportCost),
    };
  }

  if (saved) {
    const [key, value] = saved;
    additionalDetail[key] = [...((additionalDetail[key] as unknown[] | undefined) ?? []), value] as never;
    nextWorkflow[key] = value;
  }

  return { incident: { ...incident, additionalDetail }, workflow: nextWorkflow };
}
