import type { BoundaryNode } from "@/shared";
import type { ReviewFacility } from "../types/activity-facility";

/** The only status the QC team can act on. */
export const STATUS_PENDING_QC_REVIEW = "SUBMITTED_BY_SUPERVISOR";

/** The worklist's Status filter, in installation-ui's order. Labels are `CS_<code>`. */
export const FACILITY_STATUS_FILTER_CODES = [
  "SCHEDULED",
  "PENDING_INSTALLATION",
  "SUBMITTED_BY_FIELD_STAFF",
  "REJECTED_BY_FIELD_SUPERVISOR",
  STATUS_PENDING_QC_REVIEW,
  "PENDING_APPROVAL_FLAGGED_FOR_QC",
  "APPROVED_BY_QC_SPOC",
  "REJECTED_BY_QC_SPOC",
] as const;

// "Pending installation" is not a workflow status: it stands for the two assigned states.
const STATUS_FILTER_EXPANSIONS: Record<string, string[]> = {
  PENDING_INSTALLATION: ["ASSIGNED_TO_FIELD_SUPERVISOR", "ASSIGNED_TO_FIELD_STAFF"],
};

/** The workflow statuses to search for, from the Status filter's picks. */
export function toStatusQuery(statusFilterCodes: string[]): string[] {
  return statusFilterCodes.flatMap((code) => STATUS_FILTER_EXPANSIONS[code] ?? [code]);
}

/** The districts of the plan's state. */
export function stateDistricts(districts: BoundaryNode[] | undefined, stateCode: string | undefined): BoundaryNode[] {
  if (!stateCode) {
    return [];
  }
  return (districts ?? []).filter((district) => district.parentCode === stateCode);
}

/** The blocks of the picked districts: none until a district is picked. */
export function blocksOfDistricts(blocks: BoundaryNode[] | undefined, districtCodes: string[]): BoundaryNode[] {
  if (!districtCodes.length) {
    return [];
  }
  return (blocks ?? []).filter((block) => districtCodes.includes(block.parentCode));
}

/** Drops picked blocks whose district is no longer picked. */
export function pruneBlocks(
  blockCodes: string[],
  blocks: BoundaryNode[] | undefined,
  districtCodes: string[],
): string[] {
  const valid = new Set(blocksOfDistricts(blocks, districtCodes).map((block) => block.code));
  return blockCodes.filter((code) => valid.has(code));
}

/**
 * The block codes to search: the picked blocks, else every block of the picked districts, else
 * none (no boundary filter).
 */
export function toBoundaryQuery(
  districtCodes: string[],
  blockCodes: string[],
  blocks: BoundaryNode[] | undefined,
): string[] | undefined {
  if (blockCodes.length) {
    return blockCodes;
  }
  if (districtCodes.length) {
    return blocksOfDistricts(blocks, districtCodes).map((block) => block.code);
  }
  return undefined;
}

/** A row gets a checkbox only when its report is waiting for this reviewer. */
export function isSelectableFacility(facility: ReviewFacility): boolean {
  return facility.status === STATUS_PENDING_QC_REVIEW && facility.canAct;
}

export type FacilityStatusTone = "pending" | "approved" | "rejected" | "flagged" | "neutral";

/** The colour a status is shown in. */
export function facilityStatusTone(status: string): FacilityStatusTone {
  if (status === STATUS_PENDING_QC_REVIEW) return "pending";
  if (status === "APPROVED_BY_QC_SPOC") return "approved";
  if (status.startsWith("REJECTED_")) return "rejected";
  if (status === "PENDING_APPROVAL_FLAGGED_FOR_QC") return "flagged";
  return "neutral";
}
