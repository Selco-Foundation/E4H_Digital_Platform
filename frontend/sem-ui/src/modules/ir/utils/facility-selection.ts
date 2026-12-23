import { STATUS_PENDING_QC_REVIEW, type ReviewFacility } from "@/shared";

/** A row gets a checkbox only when its report is waiting for this reviewer. */
export function isSelectableFacility(facility: ReviewFacility): boolean {
  return facility.status === STATUS_PENDING_QC_REVIEW && facility.canAct;
}
