import { translateOr, useTranslate } from "@/shared";
import { FilterPopover, type FilterCategory } from "@/ui";
import { useFaBoundaries } from "../../hooks/use-fa-boundaries";
import {
  BOUNDARY_LEVELS,
  boundaryNodes,
  setBoundaryFilter,
  toBoundaryOptions,
  type BoundaryFilters,
  type BoundaryLevel,
} from "../../utils/facility-list";

interface FacilityFiltersProps {
  filters: BoundaryFilters;
  onChange: (filters: BoundaryFilters) => void;
}

/** State, district, block and facility filters: each lists only what is under those picked above it. */
export function FacilityFilters({ filters, onChange }: FacilityFiltersProps) {
  const { t } = useTranslate();
  const { data: hierarchy } = useFaBoundaries();

  const labels: Record<BoundaryLevel, string> = {
    state: translateOr(t, "CS_STATE", "State"),
    district: translateOr(t, "CS_DISTRICT", "District"),
    block: translateOr(t, "CS_BLOCK", "Block"),
    facility: translateOr(t, "CS_FACILITY", "Facility"),
  };
  const categories: FilterCategory<BoundaryLevel>[] = BOUNDARY_LEVELS.map((level) => ({
    key: level,
    label: labels[level],
    options: toBoundaryOptions(t, boundaryNodes(level, filters, hierarchy)).map(({ code, name }) => ({
      value: code,
      label: name,
    })),
    selected: filters[level] ?? [],
  }));
  const appliedCount = categories.filter((category) => category.selected.length).length;

  return (
    <FilterPopover
      categories={categories}
      onChange={(level, codes) => onChange(setBoundaryFilter(filters, level, codes, hierarchy))}
      appliedCount={appliedCount}
      canClear={appliedCount > 0}
      onClearAll={() => onChange({ state: undefined, district: undefined, block: undefined, facility: undefined })}
    />
  );
}
