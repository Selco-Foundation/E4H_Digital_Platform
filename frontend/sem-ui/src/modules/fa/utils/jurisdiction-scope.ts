import type { FaJurisdiction } from "../types/facility";
import { FACILITY_ADMIN } from "./access";

/**
 * The boundaries the user works in as a Facility Admin, for narrowing the pickers.
 *
 * Null when none are known, which means "don't narrow": an empty list would blank every picker.
 * This only narrows what is offered; the API enforces what the user may read.
 */
export function facilityAdminBoundaries(jurisdictions: FaJurisdiction[] | undefined): string[] | null {
  const codes = new Set<string>();
  for (const { boundary, roles } of jurisdictions ?? []) {
    // A jurisdiction with no roles applies to all of them: those made before role scoping have none.
    const applies = !roles?.length || roles.some((role) => role?.code === FACILITY_ADMIN);
    if (boundary && applies) {
      codes.add(boundary);
    }
  }
  return codes.size ? [...codes] : null;
}
