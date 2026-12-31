import type { HrmsJurisdiction } from "../api/hrms";

export type JurisdictionBoundaries = Record<string, string[]>;

export function aggregateBoundaryCodes(boundaries: JurisdictionBoundaries | null | undefined): string[] {
  if (!boundaries) {
    return [];
  }

  return Object.values(boundaries).flatMap((codes) => codes ?? []);
}

export function aggregateBoundaryTypes(boundaries: JurisdictionBoundaries | null | undefined): string[] {
  if (!boundaries) {
    return [];
  }

  return Object.keys(boundaries);
}

export function buildJurisdictionBoundaries(
  jurisdictions: Array<{ boundaryType?: string; boundary?: string }> | undefined,
): JurisdictionBoundaries {
  const jurisdictionBoundaries: JurisdictionBoundaries = {};

  for (const jurisdiction of jurisdictions ?? []) {
    if (!jurisdiction.boundaryType || !jurisdiction.boundary) {
      continue;
    }

    const key = jurisdiction.boundaryType.toLowerCase();
    jurisdictionBoundaries[key] = [...(jurisdictionBoundaries[key] ?? []), jurisdiction.boundary];
  }

  return jurisdictionBoundaries;
}

/**
 * The grants that apply to any of `roleCodes`, as the server reads them for `x-acting-role`: a grant
 * with no roles applies to every role. When none apply, every grant is kept, so a picker is never
 * emptied by grants that cannot be told apart.
 */
export function jurisdictionsForRoles(
  jurisdictions: HrmsJurisdiction[] | undefined,
  roleCodes: readonly string[],
): HrmsJurisdiction[] {
  const all = jurisdictions ?? [];
  const scoped = all.filter(
    ({ roles }) => !roles?.length || roles.some((role) => role.code && roleCodes.includes(role.code)),
  );
  return scoped.length ? scoped : all;
}
