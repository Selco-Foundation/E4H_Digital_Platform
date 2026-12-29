import type { AmcConfigurationRecord, AmcVisitRecord } from "../types/activity";
import { formatMonthFirst } from "./dates";

/** "6 Months", "1 Year"; "" for none. */
export function formatMonths(months: number | undefined): string {
  if (!months) {
    return "";
  }
  if (months >= 12) {
    return `${months / 12} ${months > 12 ? "Years" : "Year"}`;
  }
  return `${months} ${months > 1 ? "Months" : "Month"}`;
}

export interface AmcRow {
  id: string;
  projectName?: string;
  startDate: string;
  vendorName?: string;
  frequency: string;
  duration: string;
  completedVisits: number;
  totalVisits: number;
  status?: string;
  serialNumbers: string[];
}

export function toAmcRow(configuration: AmcConfigurationRecord, serialNumbers: string[]): AmcRow {
  return {
    id: configuration.id ?? "",
    projectName: configuration.project?.name,
    startDate: formatMonthFirst(configuration.configurationStartDate),
    vendorName: configuration.vendor?.name,
    frequency: formatMonths(configuration.visitFrequencyMonths),
    duration: formatMonths(configuration.durationMonths),
    completedVisits: configuration.completedVisits ?? 0,
    totalVisits: configuration.totalVisits ?? 0,
    status: configuration.status,
    serialNumbers,
  };
}

/** The file store id of a visit's report: there is one once the visit's form is approved. */
export function visitReportId(visit: AmcVisitRecord): string | undefined {
  const latest = visit.processInstances?.[0];
  return latest?.action === "APPROVE"
    ? latest.documents?.find((document) => document.documentType?.toUpperCase() === "AMC_INSTALLATION_FORM")?.fileStoreId
    : undefined;
}
