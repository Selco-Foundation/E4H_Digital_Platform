import type { AssessedIssue, Incident, IncidentWorkflow } from "../types/incident-details";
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
  hint: LocalizedText;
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
  /** "Assign" on an out of scope ticket explains its 50-character comment. */
  assignOutOfScopeHint: boolean;
  /** Set when the comment box has its own limit and shows a counter. */
  commentMax?: number;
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
  /** Optional: blank keeps the ticket's current assessed issue. */
  assessedIssue?: AssessedIssue;
}

export interface OutOfWarrantyAnswers {
  oowIssue: string;
  oowRootCause: string;
  oowRecommendedSolution: string;
  oowTimeToResolve: string;
  oowTotalCostOfSolution: string;
}

export interface SparePartAnswers {
  spcRootAnalysis: string;
  spcSparePartToBeReplaced: string;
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
  SPARE_PART_NEEDED: "Spare Part Needed",
  OOS_SEND_BACK : "Not out of scope - send back to vendor",
  OOW_SEND_BACK : "Not out of warranty - send back to vendor",
  ASSIGN_NEW_VENDOR : "Assign to another vendor",
  OOW_SPARE_PART : "Out of Warranty",
  REQUEST_UPDATED_QUOTATION : "Request for Updated Quotation",
  SUBMIT_UPDATED_QUOTATION : "Submit Revision",
  DECLINE : "Decline"
};

/** The drop-up's label for an action, as micro-ui's Menu names it. */
export function actionMenuLabel(action: TicketAction): LocalizedText {
  return { key: `CS_ACTION_${action}`, fallback: ACTION_NAMES[action] };
}

const OPEN_STATES = {
  rmsAssignment: "PENDINGFORASSIGNMENT_RMS_DEVICE",
  rmsTechPoc: "RMS_DEVICE_PENDING_TECH_POC",
  outOfScope: "OUT_OF_SCOPE",
  crmAssignment: "PENDINGFORASSIGNMENT",
};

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
  if (action === "OUT_OF_WARRANTY" || action === "SUBMIT") {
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
    documents = {
      label: { key: "INCIDENT_UPLOAD_IMAGE", fallback: "Upload Images" },
      hint: { key: "CS_SPARE_PART_NEEDED_FILE_LIMIT", fallback: "Upload 2 to 5 photos (JPG or PNG), up to 5 MB each" },
      required: true,
      min: 2,
      max: 5,
      videoMax: 0,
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
  } else if (action === "RESOLVE") {
    documents = {
      label: UPLOAD_FILES,
      hint: { key: "RESOLVE_RESOLUTION_REPORT", fallback: "Upload the resolution report" },
      required: !isTechPocResolution,
      min: isTechPocResolution ? 0 : 1,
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
      label: UPLOAD_FILES,
      hint,
      required: needsOne,
      min: needsOne ? 1 : 0,
      ...STANDARD_ATTACHMENTS,
      // Rejecting an out of scope ticket takes fewer files.
      ...(isRejectOutOfScope ? { max: 3, videoMax: 1 } : {}),
    };
  }

  return {
    action,
    // The dialog is titled as the menu item that opened it.
    title: actionMenuLabel(action),
    reason: reasons[action],
    pickAssignee: (action === "ASSIGN" || action === "REASSIGN") && !isRmsAssignment,
    outOfWarranty: action === "OUT_OF_WARRANTY" || action === "SUBMIT",
    sparePart: action === "SPARE_PART_NEEDED",
    assignOutOfScopeHint: action === "ASSIGN" && currentState === OPEN_STATES.outOfScope,
    commentMax: isCrmAssignment ? 500 : undefined,
    documents,
    submitLabel: isCrmAssignment ? actionMenuLabel("RESOLVE") : { key: "IM_SUBMIT", fallback: "Submit" },
  };
}

/**
 * Whether the comment box shows, and whether it must be filled (its label gets a *), for the reason
 * picked so far and the ticket's current status.
 */
export function commentRule(form: ActionForm, reason?: ReasonOption, currentState?: string) {
  const { action } = form;
  const reasonWantsComment = Boolean(reason?.wantsComment);
  const show =
    !["SENDBACK", "OUT_OF_WARRANTY", "SPARE_PART_NEEDED", "SUBMIT"].includes(action) ||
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
    (action === "RESOLVE" && currentState === OPEN_STATES.rmsTechPoc);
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

const tooLong = (value: string, max: number) => !value.trim() || value.length > max;

/** The first problem with the form, in micro-ui's order, or nothing when it can be sent. */
export function validateAction(form: ActionForm, values: ActionValues, currentState?: string): LocalizedText | undefined {
  const { action } = form;
  const comments = values.comments.trim();
  const { required: commentsRequired } = commentRule(form, values.reason, currentState);
  const isTechPocResolution = action === "RESOLVE" && currentState === OPEN_STATES.rmsTechPoc;
  const isRejectOutOfScope = action === "REJECT" && currentState === OPEN_STATES.outOfScope;
  const isAssignOutOfScope = action === "ASSIGN" && currentState === OPEN_STATES.outOfScope;
  const isCrmResolution = action === "RESOLVE" && currentState === OPEN_STATES.crmAssignment;
  const { oow, spc } = values;
  const count = values.documentCount;

  const checks: Array<[boolean, LocalizedText]> = [
    [Boolean(form.reason) && !values.reason, reasonMissing[action] ?? { key: "CS_MANDATORY_REASON", fallback: "Please select a reason" }],
    [commentsRequired && !comments, { key: "CS_MANDATORY_COMMENTS", fallback: "Please enter comments" }],
    [action === "ON_HOLD" && values.comments.length > 500, { key: "CS_ON_HOLD_COMMENT_LENGTH_LIMIT_EXCEED", fallback: "Comments can't be longer than 500 characters" }],
    [isCrmResolution && values.comments.length > 500, { key: "IM_COMMENT_MAX_500", fallback: "Comments can't be longer than 500 characters" }],
    [values.comments.length > 1000, { key: "CS_COMMENT_LENGTH_LIMIT_EXCEED", fallback: "Comments can't be longer than 1000 characters" }],
    [form.pickAssignee && !values.assigneeUuid, { key: "CS_ASSIGNEE_MANDATORY", fallback: "Please select an employee" }],
    [Boolean(assessedIssueProblem(values.assessedIssue)), assessedIssueProblem(values.assessedIssue)!],
    [form.sparePart && tooLong(spc.spcRootAnalysis, 1000), { key: "CS_SPC_ROOT_ANALYSIS_MANDATORY", fallback: "Enter the root cause analysis (up to 1000 characters)" }],
    [form.sparePart && tooLong(spc.spcSparePartToBeReplaced, 200), { key: "CS_SPC_SPARE_PART_TO_BE_REPLACED_MANDATORY", fallback: "Enter the spare part to be replaced (up to 200 characters)" }],
    [form.outOfWarranty && tooLong(oow.oowIssue, 1000), { key: "CS_OOW_ISSUE_MANDATORY", fallback: "Enter the issue observed (up to 1000 characters)" }],
    [form.outOfWarranty && tooLong(oow.oowRootCause, 1000), { key: "CS_OOW_ROOT_CAUSE_MANDATORY", fallback: "Enter the root cause (up to 1000 characters)" }],
    [form.outOfWarranty && tooLong(oow.oowRecommendedSolution, 1000), { key: "CS_OOW_RECOMMENDED_SOLUTION_MANDATORY", fallback: "Enter the recommended solution (up to 1000 characters)" }],
    [form.outOfWarranty && tooLong(oow.oowTimeToResolve, 200), { key: "CS_OOW_RESOLUTION_TIME_MANDATORY", fallback: "Enter the time to resolve (up to 200 characters)" }],
    [
      form.outOfWarranty &&
        (!oow.oowTotalCostOfSolution.trim() ||
          Number.isNaN(parseFloat(oow.oowTotalCostOfSolution)) ||
          parseFloat(oow.oowTotalCostOfSolution) > 10_000_000),
      { key: "CS_SOLUTION_COST_MANDATORY", fallback: "Enter the total cost (up to 1,00,00,000)" },
    ],
    [isTechPocResolution && comments.length < 100, { key: "RMS_TECH_POC_RESOLUTION_COMMENT_MANDATORY", fallback: "Comments must be at least 100 characters" }],
    [isRejectOutOfScope && Boolean(comments) && comments.length < 50, { key: "REJECT_OOS_TICKET_COMMENT_MANDATORY", fallback: "Comments must be at least 50 characters" }],
    [isAssignOutOfScope && comments.length < 50, { key: "ASSIGN_OOS_TICKET_COMMENT_MANDATORY", fallback: "Comments must be at least 50 characters" }],
    // A video alone still counts as the required file, as before.
    [form.documents.required && form.documents.min === 1 && count + values.videoCount === 0, { key: "CS_MANDATORY_FILE_UPLOAD", fallback: "Please upload a document" }],
    [action === "STATUS_UPDATE" && count > form.documents.max, { key: "OOW_STATUS_UPDATE_MAX_FILE_ERROR", fallback: "You can upload up to 5 files" }],
    [form.sparePart && count < 2, { key: "SPARE_PART_NEEDED_MIN_FILE_ERROR", fallback: "Upload at least 2 photos" }],
    [form.sparePart && count > 5, { key: "SPARE_PART_NEEDED_MAX_FILE_ERROR", fallback: "You can upload up to 5 photos" }],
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

/** Answers saved last time, so Submit (a revised quotation) starts from the previous one. */
export function previousOutOfWarrantyAnswers(incident: Incident): OutOfWarrantyAnswers | undefined {
  const last = (incident.additionalDetail?.oowResponses ?? []).at(-1) as Partial<OutOfWarrantyAnswers> | undefined;
  if (!last) {
    return undefined;
  }
  const text = (value: unknown) => (value == null ? "" : String(value));
  return {
    oowIssue: text(last.oowIssue),
    oowRootCause: text(last.oowRootCause),
    oowRecommendedSolution: text(last.oowRecommendedSolution),
    oowTimeToResolve: text(last.oowTimeToResolve),
    oowTotalCostOfSolution: text(last.oowTotalCostOfSolution),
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
  if (action === "REVISE") {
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
    case "OUT_OF_WARRANTY":
    case "SUBMIT":
      return input.oow ? ["oowResponses", input.oow] : undefined;
    case "SPARE_PART_NEEDED":
      return input.spc ? ["spcResponses", input.spc] : undefined;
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

  if (saved) {
    const [key, value] = saved;
    additionalDetail[key] = [...((additionalDetail[key] as unknown[] | undefined) ?? []), value] as never;
    nextWorkflow[key] = value;
  }

  return { incident: { ...incident, additionalDetail }, workflow: nextWorkflow };
}
