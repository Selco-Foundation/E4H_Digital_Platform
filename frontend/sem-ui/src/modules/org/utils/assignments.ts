import { fillPlaceholders, tenantId, translateOr, type BoundaryHierarchy, type BoundaryNode } from "@/shared";
import type { TFunction } from "i18next";
import { BOUNDARY_HIERARCHY } from "../constants/config";
import type { OrgJurisdictionRecord, OrgRole, OrgRoleGroup, RoleRef } from "../types/organisation";
import {
  areAllRolesUnscoped,
  findRoleNotAllowedAtLevel,
  findRoleWithoutJurisdiction,
  roleName,
} from "./jurisdiction-rules";
import { heldRoleGroups, roleCodesOfGroups, roleGroupKey } from "./role-groups";

/** The boundary types from the top down, with where each one's boundaries are listed. */
export const BOUNDARY_LEVELS = [
  { type: "Country", list: "countries", labelKey: "CS_COUNTRY" },
  { type: "State", list: "states", labelKey: "CS_STATE" },
  { type: "District", list: "districts", labelKey: "CS_DISTRICT" },
  { type: "Block", list: "blocks", labelKey: "CS_BLOCK" },
  { type: "Facility", list: "facilities", labelKey: "CS_FACILITY" },
] as const;

export type BoundaryLevel = (typeof BOUNDARY_LEVELS)[number];

export interface Boundary {
  code: string;
  type: string;
}

/** One row or card of the form's Assignments: a place the user works in and the roles it applies to. */
export interface Assignment {
  key: string;
  /** The stored record, when it was saved earlier. */
  saved?: OrgJurisdictionRecord;
  /** The place, at whichever level was picked last. */
  boundary?: Boundary;
  /** The role groups it applies to, as `roleGroupKey`s. Empty means every role the user holds. */
  groupKeys: string[];
  /** A saved one marked for removal; it can be restored until the form is saved. */
  isRemoved: boolean;
  /** Open as a card, rather than a row of the table. */
  isOpen: boolean;
}

export function toAssignments(jurisdictions: OrgJurisdictionRecord[], groups: OrgRoleGroup[]): Assignment[] {
  return jurisdictions.map((saved, index) => ({
    key: saved.id ?? `saved-${index}`,
    saved,
    boundary: saved.boundary ? { code: saved.boundary, type: saved.boundaryType ?? "" } : undefined,
    groupKeys: heldRoleGroups(
      groups,
      (saved.roles ?? []).flatMap((role) => (role.code ? [role.code] : [])),
    ).map(roleGroupKey),
    isRemoved: false,
    isOpen: false,
  }));
}

/** The groups an assignment still names once those the user no longer holds are left out. */
export function appliedGroupKeys(assignment: Assignment, heldGroupKeys: string[]): string[] {
  return assignment.groupKeys.filter((key) => heldGroupKeys.includes(key));
}

/** Takes the groups the user no longer holds off every assignment, for good: picking one again doesn't restore it. */
export function pruneAssignmentGroups(assignments: Assignment[], heldGroupKeys: string[]): Assignment[] {
  return assignments.map((assignment) => ({ ...assignment, groupKeys: appliedGroupKeys(assignment, heldGroupKeys) }));
}

export function boundaryName(t: TFunction, code: string): string {
  return translateOr(t, `Boundary_${code}`, code);
}

export function boundaryTypeLabel(t: TFunction, type: string): string {
  const level = BOUNDARY_LEVELS.find((candidate) => candidate.type === type);
  return level ? translateOr(t, level.labelKey, level.type) : type;
}

/** The code picked at each level: the boundary's own and those above it. Empty when it is no longer listed. */
export function boundaryPath(
  boundary: Boundary | undefined,
  hierarchy: BoundaryHierarchy,
): Partial<Record<BoundaryLevel["type"], string>> {
  const path: Partial<Record<BoundaryLevel["type"], string>> = {};
  let index = BOUNDARY_LEVELS.findIndex((level) => level.type === boundary?.type);
  let code = boundary?.code;

  while (index >= 0 && code) {
    const level = BOUNDARY_LEVELS[index];
    const node: BoundaryNode | undefined = hierarchy[level.list]?.find((candidate) => candidate.code === code);
    if (!node) break;
    path[level.type] = node.code;
    code = node.parentCode;
    index -= 1;
  }
  return path;
}

const toRoles = (codes: string[], orgRoles: OrgRole[]): RoleRef[] =>
  codes.map((code) => {
    const name = orgRoles.find((role) => role.code === code)?.name;
    // A missing name is left out, never guessed.
    return name ? { code, name } : { code };
  });

interface JurisdictionContext {
  /** The organisation's role groups. */
  groups: OrgRoleGroup[];
  /** The groups picked for the user, as `roleGroupKey`s. */
  heldGroupKeys: string[];
  orgRoles: OrgRole[];
  hierarchy: BoundaryHierarchy;
}

/** The jurisdictions to save, or why they can't be saved yet. */
export function toJurisdictions(
  t: TFunction,
  assignments: Assignment[],
  { groups, heldGroupKeys, orgRoles, hierarchy }: JurisdictionContext,
): { jurisdictions: OrgJurisdictionRecord[] } | { error: string } {
  const boundaryRequired = {
    error: translateOr(t, "ORG_ASSIGNMENT_BOUNDARY_REQUIRED", "Select a location for every assignment, or remove it"),
  };
  const userRoleCodes = roleCodesOfGroups(groups, heldGroupKeys);
  const jurisdictions: OrgJurisdictionRecord[] = [];

  for (const assignment of assignments) {
    if (!assignment.boundary) {
      // A new card left empty is ignored; a saved assignment can't lose its place.
      if (!assignment.saved) continue;
      return boundaryRequired;
    }
    jurisdictions.push({
      ...assignment.saved,
      hierarchy: assignment.saved?.hierarchy ?? BOUNDARY_HIERARCHY,
      tenantId: assignment.saved?.tenantId ?? tenantId(),
      boundary: assignment.boundary.code,
      boundaryType: assignment.boundary.type,
      isActive: !assignment.isRemoved,
      // Always sent: an empty list means every role, while HRMS reads a missing one as "unchanged".
      roles: toRoles(roleCodesOfGroups(groups, appliedGroupKeys(assignment, heldGroupKeys)), orgRoles),
    });
  }

  // The API wants an active jurisdiction even when none of the user's roles depends on one, so they get the
  // whole country. It names their roles, so that a role added later isn't covered by it unnoticed.
  if (!jurisdictions.some((jurisdiction) => jurisdiction.isActive) && areAllRolesUnscoped(userRoleCodes, orgRoles)) {
    const country = hierarchy.countries?.[0]?.code;
    if (!country) {
      return boundaryRequired;
    }
    jurisdictions.push({
      hierarchy: BOUNDARY_HIERARCHY,
      tenantId: tenantId(),
      boundary: country,
      boundaryType: "Country",
      isActive: true,
      roles: toRoles(userRoleCodes, orgRoles),
    });
  }

  const active = jurisdictions.filter((jurisdiction) => jurisdiction.isActive);
  if (!active.length) {
    return {
      error: translateOr(t, "ORG_USER_AT_LEAST_ONE_ASSIGNMENT", "Add at least one assignment for this user"),
    };
  }

  for (const jurisdiction of active) {
    const refused = findRoleNotAllowedAtLevel(jurisdiction, userRoleCodes, orgRoles);
    if (refused) {
      return {
        error: fillPlaceholders(
          translateOr(
            t,
            "ORG_JURISDICTION_LEVEL_NOT_ALLOWED_FOR_ROLE",
            "{{role}} can't be assigned at {{level}} level. Choose another level, or limit the assignment to other roles.",
          ),
          { role: roleName(refused, orgRoles), level: boundaryTypeLabel(t, jurisdiction.boundaryType ?? "") },
        ),
      };
    }
  }

  const uncovered = findRoleWithoutJurisdiction(active, userRoleCodes, orgRoles);
  if (uncovered) {
    return {
      error: fillPlaceholders(
        translateOr(t, "ORG_JURISDICTION_REQUIRED_FOR_ROLE", "{{role}} needs an assignment that applies to it"),
        { role: roleName(uncovered, orgRoles) },
      ),
    };
  }

  return { jurisdictions };
}
