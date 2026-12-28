import type { BoundaryNode } from "@/shared";
import type { FacilityListItem, FacilityRegistryFilters, RegistryFacility } from "../types/facility-registry";

/** One facility as the facilities list shows it; a missing name shows as "-". */
export function toFacilityListItem(facility: RegistryFacility): FacilityListItem {
  return {
    id: facility.facility_id ?? "",
    facilityName: facility.facility_name || "-",
    state: facility.boundary?.state ?? "",
    district: facility.boundary?.district ?? "",
    block: facility.boundary?.block ?? "",
    pocName: facility.facility_poc_name || "-",
  };
}

/** The boundaries whose parent is one of the picked codes. */
export function childrenOf(nodes: BoundaryNode[], parentCodes: string[]): BoundaryNode[] {
  return parentCodes.length ? nodes.filter((node) => parentCodes.includes(node.parentCode)) : [];
}

/**
 * The filters after one level changes: each level below keeps only the picks still under the
 * level above, as installation-ui drops a district once its state is removed.
 */
export function cascadeFacilityFilters(
  filters: FacilityRegistryFilters,
  key: keyof FacilityRegistryFilters,
  codes: string[],
  boundaries: { districts: BoundaryNode[]; blocks: BoundaryNode[]; facilities: BoundaryNode[] },
): FacilityRegistryFilters {
  const next = { ...filters, [key]: codes };
  const keepUnder = (picked: string[], nodes: BoundaryNode[], parents: string[]) => {
    const allowed = new Set(childrenOf(nodes, parents).map((node) => node.code));
    return picked.filter((code) => allowed.has(code));
  };
  if (key === "state") {
    next.district = keepUnder(next.district, boundaries.districts, next.state);
  }
  if (key === "state" || key === "district") {
    next.block = keepUnder(next.block, boundaries.blocks, next.district);
  }
  if (key !== "facility") {
    next.facility = keepUnder(next.facility, boundaries.facilities, next.block);
  }
  return next;
}

export function hasFacilityFilters(filters: FacilityRegistryFilters): boolean {
  return Object.values(filters).some((codes) => codes.length > 0);
}
