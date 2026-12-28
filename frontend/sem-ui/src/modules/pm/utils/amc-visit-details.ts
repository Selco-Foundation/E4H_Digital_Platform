import type {
  AmcFacilitySummary,
  AmcFormConfig,
  AmcVisitAuditEntry,
  AmcVisitDetail,
  AmcVisitProcessInstance,
  AmcVisitReportSection,
  AmcVisitView,
  ScheduledVisit,
} from "../types/amc-visit";
import { boundaryCode } from "./amc-visits";

/** The document type of the installation form a visit's report is submitted with. */
export const AMC_INSTALLATION_FORM_DOCUMENT = "AMC_INSTALLATION_FORM";
const SUBMIT_VISIT_REPORT_ACTION = "SUBMIT_VISIT_REPORT";

function ddMmYyyy(date: Date): string {
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
}

/** "2/5": which of the AMC's visits this is; "-" while the visit or its AMC lacks the numbers. */
export function visitAmcNumber(visit: ScheduledVisit): string {
  const visitNumber = Number(visit.visitNumber);
  const durationMonths = Number(visit.amcConfiguration?.durationMonths);
  const visitFrequencyMonths = Number(visit.amcConfiguration?.visitFrequencyMonths);
  if (!visitNumber || !durationMonths || !visitFrequencyMonths) {
    return "-";
  }
  const totalVisits = durationMonths / visitFrequencyMonths;
  return Number.isFinite(totalVisits) && totalVisits > 0 ? `${visitNumber}/${totalVisits}` : "-";
}

function joinNumbers(numbers: number[] | null | undefined): string {
  return numbers?.length ? numbers.join(", ") : "-";
}

/**
 * A visit's facts: its facility, places and status, which of the AMC's visits it is, and the
 * facility's completed and lapsed AMC numbers. The visit's own number is preferred; the summary's
 * stands in when the visit lacks the numbers to work it out.
 */
export function toAmcVisitDetail(visit: ScheduledVisit, summary: AmcFacilitySummary | undefined): AmcVisitDetail {
  const facility = visit.facility;
  const boundary = facility?.additionalDetails?.boundary;
  const ownNumber = visitAmcNumber(visit);
  return {
    id: visit.id,
    facilityName: facility?.facility_name || "-",
    facilityType: facility?.facility_type || "-",
    state: boundaryCode(boundary?.state),
    district: boundaryCode(boundary?.district),
    block: boundaryCode(boundary?.block),
    status: visit.status ?? "",
    amcNumber: ownNumber !== "-" ? ownNumber : summary?.amcNumber || "-",
    completedAmcNumbers: joinNumbers(summary?.completedAmcNumbers),
    lapsedAmcNumbers: joinNumbers(summary?.lapsedAmcNumbers),
  };
}

function parseReasons(comment: string | null | undefined): AmcVisitAuditEntry["reasons"] {
  if (!comment) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(comment);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed
      .filter((entry): entry is { reason?: unknown; comment?: unknown } => Boolean(entry) && typeof entry === "object")
      .map((entry) => ({
        reason: String(entry.reason ?? ""),
        ...(entry.comment ? { comment: String(entry.comment) } : {}),
      }))
      .filter((entry) => entry.reason || entry.comment);
  } catch {
    // A plain-text comment isn't a list of reasons; installation-ui shows none for it either.
    return [];
  }
}

/** The visit's workflow steps in the order the backend sends them, newest first, with any reasons given. */
export function toAmcVisitAuditTrail(processInstances: AmcVisitProcessInstance[] | null | undefined): AmcVisitAuditEntry[] {
  return (processInstances ?? []).map((instance, index) => {
    const time = instance.auditDetails?.lastModifiedTime;
    return {
      id: instance.id ?? String(index),
      status: instance.state?.state ?? "",
      date: time ? ddMmYyyy(new Date(time)) : "-",
      reasons: parseReasons(instance.comment),
    };
  });
}

/**
 * The installation form the visit's report was submitted with: the newest one sent with the report,
 * else the newest of any step, as installation-ui picks it.
 */
export function installationFormFileStoreId(
  processInstances: AmcVisitProcessInstance[] | null | undefined,
): string | undefined {
  const forms = (processInstances ?? [])
    .flatMap((instance) =>
      (instance.documents ?? []).map((document) => ({
        fileStoreId: document.fileStoreId ?? "",
        documentType: (document.documentType ?? "").toUpperCase(),
        action: (instance.action ?? "").toUpperCase(),
        time: Number(instance.auditDetails?.lastModifiedTime ?? 0),
      })),
    )
    .filter((form) => form.documentType === AMC_INSTALLATION_FORM_DOCUMENT && form.fileStoreId)
    .sort((a, b) => b.time - a.time);
  return (forms.find((form) => form.action === SUBMIT_VISIT_REPORT_ACTION) ?? forms[0])?.fileStoreId;
}

/** Everything a visit's page shows. */
export function toAmcVisitView(visit: ScheduledVisit, summary: AmcFacilitySummary | undefined): AmcVisitView {
  return {
    detail: toAmcVisitDetail(visit, summary),
    auditTrail: toAmcVisitAuditTrail(visit.processInstances),
    responses: visit.visitReport?.responses ?? null,
    imageFileStoreIds: (visit.visitReport?.documents ?? [])
      .map((document) => document.fileStoreId ?? "")
      .filter(Boolean),
    reportFileStoreId: installationFormFileStoreId(visit.processInstances),
  };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T/;

/** An answer as installation-ui shows it: yes/no words, dd/mm/yyyy for ISO dates; empty when not done. */
export function formatAmcResponseValue(value: unknown): string {
  if (value === true || value === "YES") return "Yes";
  if (value === false || value === "NO") return "No";
  if (value === null || value === undefined || value === "NOT_COMPLETED") return "";
  if (typeof value === "string" && ISO_DATE.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : ddMmYyyy(date);
  }
  if (Array.isArray(value)) return value.map(formatAmcResponseValue).filter(Boolean).join(", ");
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/**
 * The visit report's answers laid out by the MDMS form: the form's own fields first, then each
 * section, nested sections after their parent, every field in the form's order whether answered or not.
 */
export function buildAmcVisitReportSections(
  responses: Record<string, unknown>,
  form: AmcFormConfig | undefined,
): AmcVisitReportSection[] {
  const sections: AmcVisitReportSection[] = [];
  const walk = (node: AmcFormConfig, titleKey?: string) => {
    const items = (node.properties ?? []).map((property) => ({
      label: property.label,
      value: formatAmcResponseValue(responses[property.field]),
    }));
    if (items.length) {
      sections.push({ ...(titleKey ? { titleKey } : {}), items });
    }
    for (const child of node.children ?? []) {
      walk(child, child.sectionName);
    }
  };
  if (form) {
    walk(form);
  }
  return sections;
}
