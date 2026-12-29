import {
  jurisdictionsForRoles,
  useAuthStore,
  useBoundary,
  useFacility,
  useJurisdictionStore,
  useTranslate,
} from "@/shared";
import { hasRole, IM_SCOPE_ROLES } from "../utils/access";
import { effectiveBoundary, toBoundaryOptions } from "../utils/inbox-filter-options";

/**
 * The State → District → Block → Facility option lists behind the inbox Filters popover, for the
 * filters currently applied (`pgrQuery`), built from the user's jurisdictions for their IM roles
 * as micro-ui's inbox Filter.js does. Only mounted for users who get the popover (everyone but facility users).
 */
export function useInboxFilterOptions(pgrQuery: Record<string, string> | undefined) {
  const { t } = useTranslate();
  const userRoles = useAuthStore((state) => state.user?.roles);
  const grants = useJurisdictionStore((state) => state.hrmsUser?.jurisdictions);

  // "-" is the "no boundary" placeholder some jurisdictions carry, not a code to look up.
  const jurisdictionCodes = [
    ...new Set(jurisdictionsForRoles(grants, IM_SCOPE_ROLES).map((grant) => grant.boundary ?? "")),
  ].filter((code) => code && code !== "-");
  const boundaries = useBoundary(jurisdictionCodes).data;

  const states = toBoundaryOptions(boundaries?.states, t);
  const state = effectiveBoundary(pgrQuery?.state, states);
  const districts = state ? toBoundaryOptions(boundaries?.districts, t, state) : [];
  const district = effectiveBoundary(pgrQuery?.district, districts);
  const blocks = district ? toBoundaryOptions(boundaries?.blocks, t, district) : [];
  const block = effectiveBoundary(pgrQuery?.block, blocks);

  // The block's facilities that are O&M ready, as micro-ui lists them.
  const blockFacilityCodes = block
    ? (boundaries?.facilities ?? []).filter((node) => node.parentCode === block).map((node) => node.code)
    : [];
  // Only held roles: the facility service refuses a request naming any other.
  const actingRoles = IM_SCOPE_ROLES.filter((role) => hasRole(userRoles, role));
  const facilityData = useFacility(blockFacilityCodes, { actingRoles }).data;
  const facilities = toBoundaryOptions(
    facilityData?.facilities.map((facility) => ({ code: facility.boundaryCode, parentCode: block ?? "" })),
    t,
  );

  return {
    states,
    districts,
    blocks,
    facilities,
    /** The boundary each level is narrowed to, counting a lone option as picked. */
    selectedBoundaries: { state, district, block },
  };
}
