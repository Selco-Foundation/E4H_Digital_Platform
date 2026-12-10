import { translateOr, type BoundaryNode } from "@/shared";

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

/**
 * Picking a boundary clears everything picked below it
 * (micro-ui handleStateChange/handleDistrictChange/handleBlockChange).
 */
const CLEARED_BY: Partial<Record<InboxFilterKey, InboxFilterKey[]>> = {
  state: ["district", "block", "facility"],
  district: ["block", "facility"],
  block: ["facility"],
};

const byLabel = (a: FilterOption, b: FilterOption) => a.label.localeCompare(b.label);

export function splitCodes(value: string | undefined): string[] {
  return value ? value.split(",").filter(Boolean) : [];
}

/** `pgrQuery` with one filter set to `codes` (removed when empty) and its dependants cleared. */
export function setInboxFilter(
  pgrQuery: Record<string, string> | undefined,
  key: InboxFilterKey,
  codes: string[],
): Record<string, string> {
  const dropped = new Set<string>([key, ...(CLEARED_BY[key] ?? [])]);
  const next = Object.fromEntries(
    Object.entries(pgrQuery ?? {}).filter(([name]) => !dropped.has(name)),
  );
  return codes.length ? { ...next, [key]: codes.join(",") } : next;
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

/**
 * The boundary a level is narrowed to: the picked one, or the only one on offer. micro-ui picks a
 * lone option for the user, so someone posted to one block still gets its facility list.
 */
export function effectiveBoundary(picked: string | undefined, options: FilterOption[]): string | undefined {
  if (picked) {
    return picked;
  }
  return options.length === 1 ? options[0].value : undefined;
}
