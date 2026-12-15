import type { Incident, WorkflowTimelineCheckpoint } from "../types/incident-details";
import { formatEpochDdMmYyyy } from "./date-format";
import { getAttachmentKind, getFileName } from "./file";

/**
 * One label/value pair. `valueKey`, when set, is a localization key for the value,
 * with `value` as its fallback; otherwise `value` is shown as it is (free text, dates).
 */
export interface SummaryField {
  labelKey: string;
  label: string;
  value: string;
  valueKey?: string;
  /** For a value of several translated parts ("Type / Sub-Type"): each part's key and fallback, joined by " / ". */
  valueParts?: Array<{ key: string; fallback: string }>;
}

export interface TimelineDocument {
  url: string;
  name: string;
  kind: "image" | "pdf" | "document" | "video";
}

export interface TimelineEntry {
  id: string;
  /** Localization key for the step's title, with `title` as its fallback. */
  titleKey: string;
  title: string;
  date: string;
  updatedBy?: string;
  contact?: string;
  /** Reasons and answers recorded with the action (reopen reason, out of warranty answers…). */
  fields: SummaryField[];
  comments: string[];
  documents: TimelineDocument[];
}

const APPLY_ACTIONS = ["APPLY", "APPLY_THEFT", "APPLY_RMS_DEVICE"];
const CLOSED_AFTER_RESOLUTION = "CLOSEDAFTERRESOLUTION";
/** micro-ui's name for the "Ticket Filed" step it adds below the create step. */
const TICKET_FILED_STATUS = "PENDINGRESOLUTIONNEW";
const WORKING_ANSWERS: Record<string, string> = { FUNCTIONAL: "Yes", NON_FUNCTIONAL: "No" };

const orDash = (value?: string | null) => (value && value.trim() ? value : "-");

/** An issue's type and sub-type, each translated as its SERVICEDEFS label; "-" when there is none. */
function issueValue(type?: string, subType?: string): Pick<SummaryField, "value" | "valueParts"> {
  const codes = [type, subType].filter((code): code is string => Boolean(code && code.trim()));
  if (!codes.length) {
    return { value: "-" };
  }
  return {
    value: codes.join(" / "),
    valueParts: codes.map((code) => ({ key: `SERVICEDEFS.${code.toUpperCase()}`, fallback: code })),
  };
}

/** The Ticket Details card: the Figma's six fields, plus the Reported and Assessed issue (R-14), for every role. */
export function toTicketDetailFields(incident: Incident): SummaryField[] {
  const type = incident.incidentType ?? "";
  const working = incident.systemFunctional ?? "";

  return [
    { labelKey: "CS_COMPLAINT_DETAILS_TICKET_NO", label: "Ticket No.", value: incident.incidentId.split("/")[0] },
    {
      // Not CS_COMPLAINT_DETAILS_APPLICATION_STATUS: micro-ui's message for it is "Issue Status".
      labelKey: "IM_APPLICATION_STATUS",
      label: "Application Status",
      value: incident.applicationStatus,
      valueKey: `CS_COMMON_${incident.applicationStatus}`,
    },
    {
      labelKey: "CS_COMPLAINT_FILED_DATE",
      label: "Filed Date",
      // im-services sends filedDate 0 when it was never set, so 0 means "use the created time" (as micro-ui).
      value: formatEpochDdMmYyyy(incident.filedDate || incident.auditDetails?.createdTime),
    },
    {
      labelKey: "IM_COMPONENT",
      label: "Component",
      value: orDash(type),
      valueKey: type ? `SERVICEDEFS.${type.toUpperCase()}` : undefined,
    },
    { labelKey: "IM_REPORTED", label: "Reported", ...issueValue(incident.incidentType, incident.incidentSubType) },
    {
      labelKey: "IM_ASSESSED",
      label: "Assessed",
      ...issueValue(incident.additionalDetail?.assessedIssue?.type, incident.additionalDetail?.assessedIssue?.subType),
    },
    {
      labelKey: "IM_IS_SOLAR_SYSTEM_WORKING",
      label: "Is the Solar System Working?",
      value: WORKING_ANSWERS[working] ?? orDash(working),
      valueKey: working || undefined,
    },
    { labelKey: "CS_COMPLAINT_COMMENTS", label: "Comments", value: orDash(incident.comments) },
  ];
}

/** Newest first, so each action can take the next one off the front as the timeline is walked. */
function newestFirst(list?: unknown[]): unknown[] {
  return [...(list ?? [])].reverse();
}

function text(value: unknown): string {
  return value == null ? "" : String(value);
}

function answerFields(answers: unknown, labels: Array<[string, string, string]>): SummaryField[] {
  const record = (answers ?? {}) as Record<string, unknown>;
  return labels
    .filter(([, , field]) => text(record[field]))
    .map(([labelKey, label, field]) => ({ labelKey, label, value: text(record[field]) }));
}

function toDocuments(checkpoint: WorkflowTimelineCheckpoint): TimelineDocument[] {
  const files = (checkpoint.thumbnailsToShow?.fullImage ?? []).map((url) => ({
    url,
    name: getFileName(url),
    kind: getAttachmentKind(url),
  }));
  const videos = (checkpoint.thumbnailsToShow?.videos ?? [])
    .map((video) => video.original ?? video.master)
    .filter((url): url is string => Boolean(url))
    .map((url) => ({ url, name: getFileName(url), kind: "video" as const }));
  return [...files, ...videos];
}

/**
 * Which timeline step each record im-services stamped with an action and a time belongs to (an
 * assessed issue change, a Resolve's answers): the step of the same action closest in time to the
 * record (im-services stamps it just before the workflow records the step). Matched from the record's
 * side, so a later step of the same action can't take an earlier step's record.
 */
function assessedIssueSteps<T extends { action?: string; at?: number }>(
  steps: WorkflowTimelineCheckpoint[],
  history: T[] | undefined,
): Map<number, T> {
  const byStep = new Map<number, T>();
  for (const change of history ?? []) {
    if (!change.action || change.at === undefined) {
      continue;
    }
    let nearest: number | undefined;
    let nearestGap = Infinity;
    steps.forEach((step, index) => {
      const time = step.auditDetails?.lastModifiedEpoch;
      if (step.performedAction !== change.action || time === undefined) {
        return;
      }
      const gap = Math.abs(time - change.at!);
      if (gap < nearestGap) {
        nearest = index;
        nearestGap = gap;
      }
    });
    if (nearest !== undefined) {
      byStep.set(nearest, change);
    }
  }
  return byStep;
}

/**
 * The Ticket Summary timeline, newest first, as micro-ui builds it:
 * - a RATE replaces the CLOSE it followed;
 * - the create step's comments and files move to a "Ticket Filed" step added at the bottom;
 * - each reopen, reject, send back, out of scope, on hold, out of warranty and spare part step
 *   shows the reason or answers saved on the ticket for that time it was taken.
 */
export function buildTicketTimeline(
  checkpoints: WorkflowTimelineCheckpoint[],
  incident: Incident,
): TimelineEntry[] {
  let list = checkpoints.map((checkpoint) => ({ ...checkpoint }));

  const hasRated = list.some(
    (checkpoint) => checkpoint.status === CLOSED_AFTER_RESOLUTION && checkpoint.performedAction === "RATE",
  );
  if (hasRated) {
    list = list.filter(
      (checkpoint) => !(checkpoint.status === CLOSED_AFTER_RESOLUTION && checkpoint.performedAction === "CLOSE"),
    );
  }

  const applyIndex = list.findIndex((checkpoint) => APPLY_ACTIONS.includes(checkpoint.performedAction ?? ""));
  const hasInitiate = list.some((checkpoint) => checkpoint.performedAction === "INITIATE");
  if (applyIndex !== -1 && !hasInitiate) {
    const apply = list[applyIndex];
    list[applyIndex] = { ...apply, wfComment: [], thumbnailsToShow: {} };
    list.push({ ...apply, performedAction: "INITIATE", status: TICKET_FILED_STATUS });
  }

  const extra = incident.additionalDetail;
  const reopenReasons = newestFirst(extra?.reopenreason);
  const rejectReasons = newestFirst(extra?.rejectReason);
  const sendBackReasons = newestFirst(extra?.sendBackReason);
  const outOfScopeReasons = newestFirst(extra?.outOfScopeReason);
  const onHoldReasons = newestFirst(extra?.onHoldReason);
  const oowResponses = newestFirst(extra?.oowResponses);
  const spcResponses = newestFirst(extra?.spcResponses);
  const assessedByStep = assessedIssueSteps(list, extra?.assessedIssueHistory);
  const resolutionByStep = assessedIssueSteps(list, extra?.resolveResponses);

  return list.map((checkpoint, index) => {
    const action = checkpoint.performedAction ?? "";
    const status = checkpoint.status ?? "";
    const fields: SummaryField[] = [];

    switch (action) {
      case "REOPEN":
      case "REOPEN_RMS": {
        const reason = text(reopenReasons.shift());
        if (reason) fields.push({ labelKey: "WF_REOPEN_REASON", label: "Reopen reason", value: reason });
        break;
      }
      case "REJECT": {
        const reason = text(rejectReasons.shift());
        if (reason) fields.push({ labelKey: "WF_DECLINE_REASON", label: "Reject reason", value: reason, valueKey: reason });
        break;
      }
      case "SENDBACK": {
        const sendBack = (sendBackReasons.shift() ?? {}) as { reason?: string; subReason?: string };
        const reason = [sendBack.reason, sendBack.subReason].filter(Boolean).join(" - ");
        if (reason) fields.push({ labelKey: "WF_SENDBACK_REASON", label: "Send back reason", value: reason });
        break;
      }
      case "MARK_OUT_OF_SCOPE": {
        const reason = text(outOfScopeReasons.shift());
        if (reason) {
          fields.push({ labelKey: "WF_OUT_OF_SCOPE_REASON", label: "Out of scope reason", value: reason, valueKey: reason });
        }
        break;
      }
      case "ON_HOLD": {
        const reason = text((onHoldReasons.shift() as { reason?: string } | undefined)?.reason);
        if (reason) fields.push({ labelKey: "WF_ON_HOLD_REASON", label: "On hold reason", value: reason, valueKey: reason });
        break;
      }
      case "OUT_OF_WARRANTY":
      case "SUBMIT":
        fields.push(
          ...answerFields(oowResponses.shift(), [
            ["OOW_ACTION_ISSUE_OBSERVATION", "Issue observed", "oowIssue"],
            ["OOW_ACTION_ISSUE_ROOT_CAUSE", "Root cause", "oowRootCause"],
            ["OOW_ACTION_ISSUE_SOLUTION", "Recommended solution", "oowRecommendedSolution"],
            ["OOW_ACTION_ISSUE_RESOLUTION_TIME", "Time to resolve", "oowTimeToResolve"],
            ["OOW_ACTION_ISSUE_SOLUTION_COST", "Total cost of solution", "oowTotalCostOfSolution"],
          ]),
        );
        break;
      case "SPARE_PART_NEEDED":
        fields.push(
          ...answerFields(spcResponses.shift(), [
            ["SPC_ACTION_ROOT_CAUSE_ANALYSIS", "Root cause analysis", "spcRootAnalysis"],
            ["SPC_ACTION_SPARE_PART_TO_BE_REPLACED", "Spare part to be replaced", "spcSparePartToBeReplaced"],
          ]),
        );
        break;
    }

    // The CRM's Resolve: who resolved it, an MDMS Incident.ResolvedBy code.
    const resolvedBy = resolutionByStep.get(index)?.resolvedBy;
    if (resolvedBy) {
      fields.push({ labelKey: "IM_RESOLVED_BY", label: "Resolved By", value: resolvedBy, valueKey: resolvedBy });
    }

    const assessed = assessedByStep.get(index);
    if (assessed) {
      fields.push({ labelKey: "IM_ASSESSED_ISSUE", label: "Assessed issue", ...issueValue(assessed.type, assessed.subType) });
    }

    if (checkpoint.rating) {
      fields.push({ labelKey: "CS_COMPLAINT_RATING", label: "Rating", value: `${checkpoint.rating} / 5` });
    }

    const isFiled = status === TICKET_FILED_STATUS;
    return {
      id: `${index}-${status}-${action}`,
      titleKey: `CS_COMMON_${status}`,
      title: isFiled ? "Ticket Filed" : status || action,
      date: formatEpochDdMmYyyy(checkpoint.auditDetails?.lastModifiedEpoch),
      updatedBy: checkpoint.assigner?.name,
      contact: checkpoint.assigner?.mobileNumber,
      fields,
      comments: checkpoint.wfComment ?? [],
      documents: toDocuments(checkpoint),
    };
  });
}
