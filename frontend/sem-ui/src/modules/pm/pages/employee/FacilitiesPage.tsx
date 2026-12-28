import type { BoundaryNode } from "@/shared";
import { employeeHomePath, translateOr, useAuthStore, useTranslate } from "@/shared";
import { FacilityToolbar, Pagination, Skeleton, TopBar } from "@/ui";
import { useNavigate, useSearch } from "@tanstack/react-router";
import type { AssessmentFilterCategory } from "../../components/assessment-details/AssessmentFilterPopover";
import { AssessmentFilterPopover } from "../../components/assessment-details/AssessmentFilterPopover";
import { FacilityRegistryCardList, FacilityRegistryTable } from "../../components/facilities/FacilityRegistryList";
import { useFacilities } from "../../hooks/use-facilities";
import { useWizardBoundaries } from "../../hooks/use-project-wizard";
import type { FacilitiesRouteSearch } from "../../routes";
import type { FacilityRegistryFilterKey, FacilityRegistryFilters } from "../../types/facility-registry";
import { hasPmAccess } from "../../utils/access";
import { cascadeFacilityFilters, childrenOf, hasFacilityFilters } from "../../utils/facility-registry";
import { boundaryLabel } from "../../utils/project-labels";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page, as the other PM lists. Hidden here so the shared
// Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

/**
 * Every registered facility in the user's area: filter by State → District → Block → Facility, as
 * installation-ui, plus a search box the facility search supports; a facility opens its details.
 */
export function FacilitiesPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed search; read it loosely instead.
  const search = useSearch({ strict: false }) as FacilitiesRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: FacilitiesRouteSearch) => FacilitiesRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const pageOffset = search.pageOffset ?? 0;
  const searchText = search.search ?? "";
  const filters: FacilityRegistryFilters = {
    state: search.state ?? [],
    district: search.district ?? [],
    block: search.block ?? [],
    facility: search.facility ?? [],
  };

  const boundariesQuery = useWizardBoundaries();
  const facilitiesQuery = useFacilities({
    filters,
    searchText: searchText || undefined,
    pageOffset,
    pageSize: PAGE_SIZE,
  });

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  const facilities = facilitiesQuery.data?.facilities ?? [];
  const title = translateOr(t, "FACILITIES", "Facilities");
  const boundaries = {
    districts: boundariesQuery.data?.districts ?? [],
    blocks: boundariesQuery.data?.blocks ?? [],
    facilities: boundariesQuery.data?.facilities ?? [],
  };

  const updateSearch = (patch: Partial<FacilitiesRouteSearch>) => {
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  };

  // Each level offers what lies under the picks above it, by name, as installation-ui.
  const options = (nodes: BoundaryNode[]) =>
    nodes
      .map((node) => ({ code: node.code, label: boundaryLabel(t, node.code) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  const hint = (parentPicked: boolean, key: string, fallback: string) =>
    parentPicked ? undefined : translateOr(t, key, fallback);

  const categories: AssessmentFilterCategory<FacilityRegistryFilterKey>[] = [
    {
      key: "state",
      label: translateOr(t, "CS_STATE", "State"),
      options: options(boundariesQuery.data?.states ?? []),
    },
    {
      key: "district",
      label: translateOr(t, "CS_DISTRICT", "District"),
      options: options(childrenOf(boundaries.districts, filters.state)),
      emptyHint: hint(filters.state.length > 0, "ES_PM_FILTER_SELECT_STATE_FIRST", "Select a state first"),
    },
    {
      key: "block",
      label: translateOr(t, "CS_BLOCK", "Block"),
      options: options(childrenOf(boundaries.blocks, filters.district)),
      emptyHint: hint(filters.district.length > 0, "QC_FILTER_SELECT_DISTRICT_FIRST", "Select a district first"),
    },
    {
      key: "facility",
      label: translateOr(t, "CS_FACILITY", "Facility"),
      options: options(childrenOf(boundaries.facilities, filters.block)),
      emptyHint: hint(filters.block.length > 0, "ES_PM_FILTER_SELECT_BLOCK_FIRST", "Select a block first"),
    },
  ];

  // A changed filter drops the picks below it that no longer fit, and starts again from the first page.
  const changeFilter = (key: FacilityRegistryFilterKey, codes: string[]) => {
    const next = cascadeFacilityFilters(filters, key, codes, boundaries);
    updateSearch({
      state: next.state.length ? next.state : undefined,
      district: next.district.length ? next.district : undefined,
      block: next.block.length ? next.block : undefined,
      facility: next.facility.length ? next.facility : undefined,
      pageOffset: 0,
    });
  };

  const emptyMessage = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let list;
  if (facilitiesQuery.isError) {
    list = emptyMessage(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (facilitiesQuery.isPending) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (facilities.length === 0) {
    list = emptyMessage(translateOr(t, "CS_NO_FACILITIES_FOUND", "No facilities found"));
  } else {
    // Phones get one card per facility instead of the wide table.
    list = (
      <>
        <div className="hidden md:block">
          <FacilityRegistryTable facilities={facilities} />
        </div>
        <div className="md:hidden">
          <FacilityRegistryCardList facilities={facilities} />
        </div>
      </>
    );
  }

  const goToOffset = (nextOffset: number) => updateSearch({ pageOffset: Math.max(0, nextOffset) });

  return (
    <div className="space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: title },
        ]}
      />

      <FacilityToolbar
        filters={<AssessmentFilterPopover categories={categories} filters={filters} onChange={changeFilter} />}
        search={searchText}
        onSearchChange={(value) => updateSearch({ search: value || undefined, pageOffset: 0 })}
        canClear={hasFacilityFilters(filters)}
        onClearAll={() =>
          updateSearch({ state: undefined, district: undefined, block: undefined, facility: undefined, pageOffset: 0 })
        }
      />

      {list}

      <div className={NO_PAGE_SIZE}>
        <Pagination
          currentPage={Math.floor(pageOffset / PAGE_SIZE)}
          totalRecords={facilitiesQuery.data?.totalCount ?? 0}
          pageSizeLimit={PAGE_SIZE}
          onNextPage={() => goToOffset(pageOffset + PAGE_SIZE)}
          onPrevPage={() => goToOffset(pageOffset - PAGE_SIZE)}
          onPageChange={(page) => goToOffset(page * PAGE_SIZE)}
          onPageSizeChange={() => undefined}
        />
      </div>
    </div>
  );
}
