import { jurisdictionsForRoles, useBoundary, useJurisdictionStore, useTranslate } from "@/shared";
import { IM_SCOPE_ROLES } from "../utils/access";
import { boundaryCodesOf, narrowBoundaries, toBoundaryOptions } from "../utils/inbox-filter-options";

/**
 * The State → District → Block option lists behind the inbox Filters popover, for the filters
 * currently applied (`pgrQuery`), built from the user's jurisdictions for their IM roles. The
 * Facility options are searched separately (`useFacilityFilterOptions`). Only mounted for users who
 * get the popover (everyone but facility users).
 */
export function useInboxFilterOptions(pgrQuery: Record<string, string> | undefined) {
  const { t } = useTranslate();
  const allGrants = useJurisdictionStore((state) => state.hrmsUser?.jurisdictions);
  const grants = jurisdictionsForRoles(allGrants, IM_SCOPE_ROLES);
  const { data: hierarchy, isLoading } = useBoundary(boundaryCodesOf(grants));
  const narrowed = narrowBoundaries(hierarchy, pgrQuery);

  return {
    hierarchy,
    grants,
    isLoading,
    states: toBoundaryOptions(hierarchy?.states, t),
    districts: toBoundaryOptions(narrowed.districts, t),
    blocks: toBoundaryOptions(narrowed.blocks, t),
  };
}
