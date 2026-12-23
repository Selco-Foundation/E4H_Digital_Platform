import type { ProjectDetail, ProjectListItem, ProjectSearchRow } from "../types/project";
import { formatEpochDdMonthYyyy } from "./date-format";

export const DRAFT_STATUS = "DRAFT";

export function toProjectListItem({ project, status }: ProjectSearchRow): ProjectListItem {
  return {
    id: project.id,
    name: project.name || "-",
    stateCode: project.additionalDetails?.geographyDetails?.state?.code || undefined,
    projectType: project.projectType || "-",
    startDate: formatEpochDdMonthYyyy(project.startDate),
    endDate: formatEpochDdMonthYyyy(project.endDate),
    status: status ? status.toUpperCase() : DRAFT_STATUS,
    healthFacilitiesCount: project.additionalDetails?.hlsCount ?? 0,
  };
}

export function toProjectDetail({ project, status }: ProjectSearchRow): ProjectDetail {
  const geography = project.additionalDetails?.geographyDetails;
  return {
    id: project.id,
    name: project.name || "-",
    projectType: project.projectType || "-",
    status: status ? status.toUpperCase() : DRAFT_STATUS,
    isDraft: !status,
    startDate: formatEpochDdMonthYyyy(project.startDate),
    endDate: formatEpochDdMonthYyyy(project.endDate),
    stateCode: geography?.state?.code || undefined,
    districtsCount: geography?.districts?.length ?? 0,
    blocksCount: geography?.blocks?.length ?? 0,
    justificationCode: project.additionalDetails?.justificationCode || "-",
  };
}

/** "ASSIGNED_TO_FIELD_STAFF" -> "Assigned To Field Staff": the fallback while a status key is missing. */
export function humanizeStatus(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}
