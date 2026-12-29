import type {
  ActivityFacilityRecord,
  ActivityTransaction,
  WorkflowDocument,
  WorkflowStep,
} from "../types/activity";
import { isRectificationSite } from "./activities";
import { formatDayFirst } from "./dates";

const CUSTOM = "CUSTOM";

/** "Custom" stands for a value typed in by hand, kept in a field of its own. */
const orCustom = (value: string | undefined, custom: string | undefined) =>
  value?.toUpperCase() === CUSTOM ? custom || value : value;

export interface ActivitySummary {
  activityType?: string;
  facilityName?: string;
  planName?: string;
  facilityType?: string;
  district?: string;
  block?: string;
  status?: string;
  systemType?: string;
  designType?: string;
  capacity?: string;
  isRectification: boolean;
}

export function toActivitySummary(activity: ActivityFacilityRecord | undefined): ActivitySummary {
  const details = activity?.additionalDetails;
  return {
    activityType: activity?.activityType,
    facilityName: activity?.facility?.facility_name,
    planName: activity?.fieldPlan?.name,
    facilityType: activity?.facility?.facility_type,
    district: activity?.facility?.boundary?.district,
    block: activity?.facility?.boundary?.block,
    status: activity?.status,
    systemType: details?.systemType,
    designType: orCustom(details?.solarSolutionDesignType, details?.customSolarSolutionDesignType),
    capacity: orCustom(details?.totalSystemCapacity, details?.customTotalSystemCapacity),
    isRectification: isRectificationSite(details),
  };
}

export interface AuditReason {
  reason?: string;
  comment?: string;
}

export interface AuditStep {
  id: string;
  status: string;
  date: string;
  /** A reviewer's reasons, by the asset type they are about. */
  reasons: Array<{ assetType: string; items: AuditReason[] }>;
}

function toReason(message: string | undefined): AuditReason {
  try {
    const parsed: unknown = JSON.parse(message ?? "");
    if (parsed && typeof parsed === "object") {
      return parsed;
    }
  } catch {
    // Not JSON: the message is the reason itself.
  }
  return { reason: message };
}

export function toAuditTrail(
  workflow: WorkflowStep[] | undefined,
  transactions: ActivityTransaction[] | undefined,
): AuditStep[] {
  return (workflow ?? []).map((step, index) => {
    const reasons = new Map<string, AuditReason[]>();
    // Of several transactions for one step, the last counts.
    const transaction = transactions?.filter((entry) => entry.processInstanceId === step.id).at(-1);
    for (const comment of transaction?.comments ?? []) {
      const assetType = comment.assetType?.toUpperCase() ?? "";
      reasons.set(assetType, [...(reasons.get(assetType) ?? []), toReason(comment.commentMessage)]);
    }
    return {
      id: step.id ?? String(index),
      status: step.state?.state?.toUpperCase() ?? "",
      date: formatDayFirst(step.auditDetails?.lastModifiedTime),
      reasons: [...reasons].map(([assetType, items]) => ({ assetType, items })),
    };
  });
}

/** The steps that carry the report's documents. */
const REPORT_ACTIONS = [
  "SUBMIT_REPORT_A",
  "SUBMIT_REPORT_B",
  "APPROVE",
  "REJECT_AND_ASSIGN_FOR_FIELD_QC",
  "FLAG_FOR_QC",
];

export interface ReportDocument {
  fileStoreId: string;
  kind: "image" | "video" | "completionReport" | "supporting";
  /** Images and videos: the asset type they show. */
  assetType?: string;
}

/** What a document of the latest step is, or none when the report doesn't show it. */
function toReportDocument(document: WorkflowDocument, action: string): ReportDocument | undefined {
  const type = document.documentType?.toUpperCase() ?? "";
  if (!document.fileStoreId) {
    return undefined;
  }
  const base = { fileStoreId: document.fileStoreId };
  if (type.includes("IMAGE")) {
    return { ...base, kind: "image", assetType: type.split("-")[0] };
  }
  if (type.includes("VIDEO")) {
    return { ...base, kind: "video", assetType: type.split("-")[0] };
  }
  // The completion report belongs to Report B, so nothing sent with Report A counts as one.
  if (action === "SUBMIT_REPORT_A") {
    return undefined;
  }
  if (type === "INSTALLATION_REPORT") {
    return { ...base, kind: "supporting" };
  }
  return type === "INSTALLATION_REPORT_BOM" ? { ...base, kind: "completionReport" } : undefined;
}

export function reportDocuments(workflow: WorkflowStep[] | undefined): ReportDocument[] {
  const latest = workflow?.[0];
  const action = latest?.action ?? "";
  if (!REPORT_ACTIONS.includes(action)) {
    return [];
  }
  return (latest?.documents ?? []).flatMap((document) => toReportDocument(document, action) ?? []);
}
