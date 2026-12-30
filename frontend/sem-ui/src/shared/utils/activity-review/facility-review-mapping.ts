import type { ActivityFacilityRow, ActivityTransaction, ActivityWorkflowStep } from "../../types/activity-facility";
import type { AuditCheckpoint, AuditReason, AuditSectionReasons, FacilityReviewDetail } from "../../types/facility-review";
import { formatEpochDdMmYyyy } from "../date-format";
import { isRectificationSite } from "./rectification";

/** A "CUSTOM" pick means the value the field team typed instead. */
function customAware(value: unknown, customValue: unknown): string | undefined {
  const text = value === undefined || value === null || value === "" ? undefined : String(value);
  if (text?.toUpperCase() === "CUSTOM" && customValue !== undefined && customValue !== null && customValue !== "") {
    return String(customValue);
  }
  return text;
}

function optionalText(value: unknown): string | undefined {
  return value === undefined || value === null || value === "" ? undefined : String(value);
}

/**
 * A rejection comment is a JSON `{ reason, comment, sectionLabel }`; an older plain-text one is
 * kept as the reason.
 */
function parseRejectionComment(message: string | undefined): AuditReason & { sectionLabel?: string } {
  if (!message) {
    return { reason: "" };
  }
  try {
    const parsed = JSON.parse(message) as { reason?: unknown; comment?: unknown; sectionLabel?: unknown };
    if (parsed && typeof parsed === "object") {
      return {
        reason: optionalText(parsed.reason) ?? "",
        comment: optionalText(parsed.comment),
        sectionLabel: optionalText(parsed.sectionLabel),
      };
    }
  } catch {
    // Not JSON: plain text.
  }
  return { reason: message };
}

/** Each workflow step with the rejection reasons given at it, grouped by the part of the report. */
export function buildAuditTrail(
  workflow: ActivityWorkflowStep[] | undefined,
  transactions: ActivityTransaction[] | undefined,
): AuditCheckpoint[] {
  const transactionsByStep = new Map<string, ActivityTransaction>();
  for (const transaction of transactions ?? []) {
    if (transaction.processInstanceId) {
      transactionsByStep.set(transaction.processInstanceId, transaction);
    }
  }

  return (workflow ?? []).map((step, index) => {
    const sections = new Map<string, AuditSectionReasons>();
    for (const comment of transactionsByStep.get(step.id ?? "")?.comments ?? []) {
      const section = (comment.assetType ?? "").toUpperCase();
      const { sectionLabel, ...reason } = parseRejectionComment(comment.commentMessage);
      const entry = sections.get(section) ?? { section, reasons: [] };
      entry.reasons.push(reason);
      entry.sectionLabel ??= sectionLabel;
      sections.set(section, entry);
    }

    return {
      id: step.id ?? String(index),
      status: step.state?.state ?? "",
      date: formatEpochDdMmYyyy(step.auditDetails?.lastModifiedTime),
      sections: [...sections.values()],
    };
  });
}

export function toFacilityReviewDetail(row: ActivityFacilityRow): FacilityReviewDetail {
  const record = row.activityFacility;
  const details = record.additionalDetails ?? {};

  return {
    facility: {
      id: record.id,
      facilityName: record.facility?.facility_name ?? "",
      projectName: record.fieldPlan?.project?.name,
      fieldPlanName: record.fieldPlan?.name,
      facilityType: record.facility?.facility_type,
      status: record.status ?? "",
      canAct: record.canAct === true,
      district: record.facility?.boundary?.district,
      block: record.facility?.boundary?.block,
      systemType: optionalText(details.systemType),
      solarSolutionDesignType: customAware(details.solarSolutionDesignType, details.customSolarSolutionDesignType),
      totalSystemCapacity: customAware(details.totalSystemCapacity, details.customTotalSystemCapacity),
      isRectificationSite: isRectificationSite(details),
    },
    auditTrail: buildAuditTrail(row.workflow, row.transactions),
    latestAction: row.workflow?.[0]?.action,
    workflowDocuments: row.workflow?.[0]?.documents ?? [],
  };
}
