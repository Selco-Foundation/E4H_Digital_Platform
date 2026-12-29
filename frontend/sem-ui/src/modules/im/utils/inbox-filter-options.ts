import {
  translateOr,
  type BoundaryHierarchy,
  type BoundaryNode,
  type FacilitySearchCriteria,
  type HrmsJurisdiction,
} from "@/shared";

/**
 * Option lists and selection rules for the inbox filters, ported from micro-ui's inbox Filter.js.
 * Selections live in the URL as `filter.pgrQuery`, one comma-joined string of codes per filter.
 */

export interface FilterOption {
  value: string;
  label: string;
  /** Tickets with this value, shown after the label (Status options only). */
  count?: number;
}

type Translate = (key: string) => string;

/** The filters kept in `pgrQuery`, under the names the inbox search reads them by. */
export type InboxFilterKey = "applicationStatus" | "state" | "district" | "block" | "facility";

const byLabel = (a: FilterOption, b: FilterOption) => a.label.localeCompare(b.label);

export function splitCodes(value: string | undefined): string[] {
  return value ? value.split(",").filter(Boolean) : [];
}

/** `pgrQuery` with one filter set to `codes`, or removed when empty. */
export function setInboxFilter(
  pgrQuery: Record<string, string> | undefined,
  key: InboxFilterKey,
  codes: string[],
): Record<string, string> {
  const next = { ...pgrQuery };
  if (codes.length) {
    next[key] = codes.join(",");
  } else {
    delete next[key];
  }
  return next;
}

/**
 * What each level offers under the picks above it: everything while no parent is picked, otherwise
 * only the children of the picked parents (Livelihood's inbox filter).
 */
export function narrowBoundaries(
  hierarchy: BoundaryHierarchy | undefined,
  pgrQuery: Record<string, string> | undefined,
): { districts: BoundaryNode[]; blocks: BoundaryNode[]; facilities: BoundaryNode[] } {
  const within = (nodes: BoundaryNode[] | undefined, parents: string[] | undefined) => {
    if (!parents) return nodes ?? [];
    const wanted = new Set(parents);
    return (nodes ?? []).filter((node) => wanted.has(node.parentCode));
  };
  /** A level's picks, else everything it offers once a level above has narrowed it. */
  const parentsFrom = (picked: string[], offered: BoundaryNode[], narrowed: boolean) => {
    if (picked.length) return picked;
    return narrowed ? offered.map((node) => node.code) : undefined;
  };

  const states = splitCodes(pgrQuery?.state);
  const stateParents = states.length ? states : undefined;
  const districts = within(hierarchy?.districts, stateParents);
  const districtParents = parentsFrom(splitCodes(pgrQuery?.district), districts, Boolean(stateParents));
  const blocks = within(hierarchy?.blocks, districtParents);
  const blockParents = parentsFrom(splitCodes(pgrQuery?.block), blocks, Boolean(districtParents));
  return { districts, blocks, facilities: within(hierarchy?.facilities, blockParents) };
}

/** `setInboxFilter` for a geography level: picks below that no longer fit under it are dropped. */
export function setGeographyFilter(
  pgrQuery: Record<string, string> | undefined,
  key: InboxFilterKey,
  codes: string[],
  hierarchy: BoundaryHierarchy | undefined,
): Record<string, string> {
  let next = setInboxFilter(pgrQuery, key, codes);
  if (!hierarchy) return next;

  const levels = [
    ["district", "districts"],
    ["block", "blocks"],
    ["facility", "facilities"],
  ] as const;
  const changed = ["state", "district", "block", "facility"].indexOf(key);
  for (const [level, offeredAs] of levels.slice(changed)) {
    const offered = new Set(narrowBoundaries(hierarchy, next)[offeredAs].map((node) => node.code));
    next = setInboxFilter(next, level, splitCodes(next[level]).filter((code) => offered.has(code)));
  }
  return next;
}

/**
 * The boundary part of the facility search behind the Facility filter: the lowest level picked, else
 * the caller's own jurisdictions. Those can sit at mixed levels, and the service ANDs one level
 * against another but unions the codes within one, so they all go under `block`, which accepts a
 * code of any level. `undefined` means there is nothing to search in.
 */
export function facilityBoundaryCriteria(
  pgrQuery: Record<string, string> | undefined,
  grants: HrmsJurisdiction[],
): Pick<FacilitySearchCriteria, "state" | "district" | "block"> | undefined {
  for (const level of ["block", "district", "state"] as const) {
    const picked = splitCodes(pgrQuery?.[level]);
    if (picked.length) return { [level]: picked };
  }
  if (grants.some((grant) => grant.boundaryType === "Country")) return {};
  const codes = boundaryCodesOf(grants);
  return codes.length ? { block: codes } : undefined;
}

/** The distinct codes of these jurisdictions. "-" is a "no boundary" placeholder some carry. */
export function boundaryCodesOf(grants: HrmsJurisdiction[]): string[] {
  return [...new Set(grants.map((grant) => grant.boundary ?? ""))].filter((code) => code && code !== "-");
}

/** Distinct boundaries, optionally only the children of `parentCode`, labelled `Boundary_<code>`. */
export function toBoundaryOptions(
  nodes: BoundaryNode[] | undefined,
  t: Translate,
  parentCode?: string,
): FilterOption[] {
  const codes = new Set<string>();
  for (const node of nodes ?? []) {
    if (node.code && (parentCode === undefined || node.parentCode === parentCode)) {
      codes.add(node.code);
    }
  }
  return [...codes]
    .map((code) => ({ value: code, label: translateOr(t, `Boundary_${code}`, code) }))
    .sort(byLabel);
}
