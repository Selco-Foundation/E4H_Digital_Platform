import { toOptionalStrings, toPagedSearch, type PagedRouteSearch } from "@/ui";
import { tenantId, translateOr, type BoundaryHierarchy, type BoundaryNode } from "@/shared";
import type { TFunction } from "i18next";
import type { FacilityRecord, FacilitySearchCriteria } from "../types/facility";

export type BoundaryLevel = "state" | "district" | "block" | "facility";

export const BOUNDARY_LEVELS: BoundaryLevel[] = ["state", "district", "block", "facility"];

const HIERARCHY_KEY = { state: "states", district: "districts", block: "blocks", facility: "facilities" } as const;

/** The picked boundary codes per level. */
export type BoundaryFilters = Partial<Record<BoundaryLevel, string[]>>;

/** The facility list's search, filters and page, kept in the URL. */
export interface FacilityListRouteSearch extends PagedRouteSearch, BoundaryFilters {}

export function toFacilityListSearch(search: Record<string, unknown>): FacilityListRouteSearch {
  return {
    ...toPagedSearch(search),
    state: toOptionalStrings(search.state),
    district: toOptionalStrings(search.district),
    block: toOptionalStrings(search.block),
    facility: toOptionalStrings(search.facility),
  };
}

/** What a level offers: every state, and below that only the children of what is picked above. */
export function boundaryNodes(
  level: BoundaryLevel,
  filters: BoundaryFilters,
  hierarchy: BoundaryHierarchy | undefined,
): BoundaryNode[] {
  const nodes = hierarchy?.[HIERARCHY_KEY[level]] ?? [];
  const parentLevel = BOUNDARY_LEVELS[BOUNDARY_LEVELS.indexOf(level) - 1];
  if (!parentLevel) {
    return nodes;
  }
  const parents = new Set(filters[parentLevel]);
  return nodes.filter((node) => parents.has(node.parentCode));
}

/** The filters with `level` set to `codes`, and everything below that lost its parent dropped. */
export function setBoundaryFilter(
  filters: BoundaryFilters,
  level: BoundaryLevel,
  codes: string[],
  hierarchy: BoundaryHierarchy | undefined,
): BoundaryFilters {
  const next: BoundaryFilters = {};
  let isBelow = false;
  for (const current of BOUNDARY_LEVELS) {
    let picked = current === level ? codes : (filters[current] ?? []);
    if (isBelow) {
      const offered = new Set(boundaryNodes(current, next, hierarchy).map((node) => node.code));
      picked = picked.filter((code) => offered.has(code));
    }
    next[current] = picked.length ? picked : undefined;
    isBelow ||= current === level;
  }
  return next;
}

export function boundaryName(t: TFunction, code: string): string {
  return translateOr(t, `Boundary_${code}`, code);
}

/** Boundaries as `{code, name}`, sorted by name. */
export function toBoundaryOptions(t: TFunction, nodes: BoundaryNode[]) {
  return nodes
    .map(({ code }) => ({ code, name: boundaryName(t, code) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * What the list and its download search by: only what the user picked. The API limits the result to
 * the user's own area, so their jurisdictions are never sent: a stale copy would hide facilities.
 */
export function toFacilityFilters(
  filters: BoundaryFilters & { search?: string },
): Omit<FacilitySearchCriteria, "tenantId"> {
  const searchText = filters.search?.trim();
  return {
    ...(filters.state?.length ? { state: filters.state } : {}),
    ...(filters.district?.length ? { district: filters.district } : {}),
    ...(filters.block?.length ? { block: filters.block } : {}),
    ...(filters.facility?.length ? { boundaryCodes: filters.facility } : {}),
    ...(searchText ? { searchText } : {}),
  };
}

export function toFacilityListCriteria(filters: FacilityListRouteSearch): FacilitySearchCriteria {
  return {
    tenantId: [tenantId()],
    ...toFacilityFilters(filters),
    limit: filters.pageSize,
    offset: filters.pageOffset,
  };
}

export interface FacilityRow {
  id: string;
  name?: string;
  state?: string;
  district?: string;
  block?: string;
  category?: string;
  type?: string;
}

export function toFacilityRow(facility: FacilityRecord): FacilityRow {
  return {
    id: facility.facility_id ?? "",
    name: facility.facility_name,
    state: facility.boundary?.state,
    district: facility.boundary?.district,
    block: facility.boundary?.block,
    category: facility.facility_category,
    type: facility.facility_type,
  };
}
