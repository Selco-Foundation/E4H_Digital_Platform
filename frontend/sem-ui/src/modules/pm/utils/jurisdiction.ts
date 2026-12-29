import type { BoundaryHierarchy, BoundaryNode, HrmsJurisdiction } from "@/shared";
import { PM_ACTING_ROLE } from "./access";

/** Some grants carry this instead of a boundary code. */
const NO_BOUNDARY = "-";

/** A grant with no roles predates role scoping and applies to every role the user holds. */
function appliesToPm(grant: HrmsJurisdiction): boolean {
  return !grant.roles?.length || grant.roles.some((role) => role.code === PM_ACTING_ROLE);
}

/**
 * The boundary codes of the user's Project Manager grants, as installation-ui's PM reads them.
 *
 * Null, not empty, when nothing should be narrowed: the grants aren't known, or none applies to
 * the Project Manager role. An empty picker would block the screen with nothing to explain it, so
 * showing everything is the right failure. This narrows what is offered; the server enforces.
 */
export function pmJurisdictionCodes(grants: HrmsJurisdiction[] | undefined): string[] | null {
  const codes = new Set<string>();
  for (const grant of grants ?? []) {
    if (grant.boundary && grant.boundary !== NO_BOUNDARY && appliesToPm(grant)) codes.add(grant.boundary);
  }
  return codes.size ? [...codes] : null;
}

/** The user's Project Manager areas, for narrowing a picker. */
export interface JurisdictionScope {
  /** The places under the user's Project Manager grants; null when nothing is narrowed. */
  areas: BoundaryHierarchy | null;
  /** The areas are still loading: offer nothing new until they arrive. */
  isLoading: boolean;
}

/**
 * The project's districts and blocks that fall inside the user's Project Manager areas, so a plan
 * isn't scheduled into an area that isn't theirs by accident.
 *
 * `keep` holds codes already picked or locked on the record: those stay on offer even outside the
 * areas, since dropping them would quietly take them off the plan when it is saved again.
 */
export function narrowToJurisdiction(
  project: BoundaryHierarchy,
  scope: JurisdictionScope | undefined,
  keep: ReadonlySet<string>,
): BoundaryHierarchy {
  if (!scope || (!scope.isLoading && !scope.areas)) return project;

  const allowed = new Set([...(scope.areas?.districts ?? []), ...(scope.areas?.blocks ?? [])].map((node) => node.code));
  const onOffer = (node: BoundaryNode) => allowed.has(node.code) || keep.has(node.code);

  return {
    ...project,
    districts: project.districts?.filter(onOffer),
    blocks: project.blocks?.filter(onOffer),
  };
}
