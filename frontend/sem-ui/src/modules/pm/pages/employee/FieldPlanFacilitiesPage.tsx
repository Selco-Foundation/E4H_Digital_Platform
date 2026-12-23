import {
  blocksOfDistricts,
  employeeHomePath,
  FACILITY_STATUS_FILTER_CODES,
  pruneBlocks,
  toBoundaryQuery,
  toStatusQuery,
  translateOr,
  useActivityFacilities,
  useAuthStore,
  useBoundary,
  useTranslate,
  type ReviewFacility,
} from "@/shared";
import {
  FacilityCardList,
  FacilityFilterPopover,
  FacilityTable,
  FacilityToolbar,
  Pagination,
  Skeleton,
  TopBar,
  type FacilityFilterKey,
  type FacilityFilters,
} from "@/ui";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useFieldPlan } from "../../hooks/use-field-plans";
import type { FieldPlanFacilitiesRouteSearch } from "../../routes";
import { hasPmAccess } from "../../utils/access";
import { pmFacilityActivityDetailsPath, pmFieldPlansPath } from "../../utils/paths";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page. Hidden here so the shared Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

/** A field plan's installations: filter by district, block and status, and search by facility name. */
export function FieldPlanFacilitiesPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed params and search; read them loosely instead.
  const { fieldPlanId = "" } = useParams({ strict: false }) as { fieldPlanId?: string };
  const search = useSearch({ strict: false }) as FieldPlanFacilitiesRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: FieldPlanFacilitiesRouteSearch) => FieldPlanFacilitiesRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const pageOffset = search.pageOffset ?? 0;
  const searchText = search.search ?? "";
  const filters: FacilityFilters = {
    district: search.district ?? [],
    block: search.block ?? [],
    status: search.status ?? [],
  };

  const allowed = hasPmAccess(user?.roles);
  const planQuery = useFieldPlan(fieldPlanId || undefined);
  const plan = planQuery.data;
  const boundaryQuery = useBoundary(plan?.stateCode ? [plan.stateCode] : []);
  // Only the districts and blocks the field plan covers, as installation-ui offers them.
  const planDistricts = (boundaryQuery.data?.districts ?? []).filter((district) =>
    plan?.districtCodes.includes(district.code),
  );
  const planBlocks = (boundaryQuery.data?.blocks ?? []).filter((block) => plan?.blockCodes.includes(block.code));

  const boundaryCodes = toBoundaryQuery(filters.district, filters.block, planBlocks);
  const statuses = toStatusQuery(filters.status);
  // A district pick needs its blocks before the search can be narrowed to them.
  const boundaryReady = !filters.district.length || Boolean(boundaryQuery.data);

  const facilitiesQuery = useActivityFacilities({
    fieldPlanId: plan && boundaryReady ? plan.id : undefined,
    activityCodes: plan?.activityCodes,
    boundaryCodes,
    statuses,
    searchText: searchText || undefined,
    pageOffset,
    pageSize: PAGE_SIZE,
    enabled: allowed,
  });

  if (!allowed) {
    return null;
  }

  const facilities = facilitiesQuery.data?.facilities ?? [];
  const boundaryLabel = (code: string) => translateOr(t, `Boundary_${code}`, code);
  const plansTitle = translateOr(t, "ES_PM_FIELD_PLANS", "Field Plans");

  const districtOptions = planDistricts.map((district) => ({
    code: district.code,
    label: boundaryLabel(district.code),
  }));
  const blockOptions = blocksOfDistricts(planBlocks, filters.district).map((block) => ({
    code: block.code,
    label: boundaryLabel(block.code),
  }));
  const statusOptions = FACILITY_STATUS_FILTER_CODES.map((code) => ({
    code,
    label: translateOr(t, `CS_${code}`, code),
  }));

  const updateSearch = (patch: Partial<FieldPlanFacilitiesRouteSearch>) => {
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  };

  // A changed filter or search starts again from the first page.
  const changeFilter = (key: FacilityFilterKey, codes: string[]) => {
    const next: FacilityFilters = { ...filters, [key]: codes };
    if (key === "district") {
      next.block = pruneBlocks(filters.block, planBlocks, codes);
    }
    updateSearch({
      district: next.district.length ? next.district : undefined,
      block: next.block.length ? next.block : undefined,
      status: next.status.length ? next.status : undefined,
      pageOffset: 0,
    });
  };

  const canClear = Boolean(filters.district.length || filters.block.length || filters.status.length);

  const emptyMessage = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  const planMissing = planQuery.isSuccess && !plan;
  const loading = planQuery.isLoading || (Boolean(plan) && facilitiesQuery.isPending);

  let list;
  if (planQuery.isError || facilitiesQuery.isError) {
    list = emptyMessage(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (planMissing) {
    list = emptyMessage(translateOr(t, "ES_PM_NO_FIELD_PLANS_FOUND", "No field plans found"));
  } else if (loading) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (facilities.length === 0) {
    list = emptyMessage(translateOr(t, "CS_NO_FACILITIES_FOUND", "No facilities found"));
  } else {
    const listProps = {
      facilities,
      rowPath: (facility: ReviewFacility) => pmFacilityActivityDetailsPath(fieldPlanId, facility.id),
      showActivityType: true,
    };
    // Phones get one card per installation instead of the wide table.
    list = (
      <div className="md:rounded-xl md:bg-neutral-25 md:px-4 md:py-6 md:shadow-default">
        <div className="hidden w-full md:block">
          <FacilityTable {...listProps} />
        </div>
        <div className="w-full md:hidden">
          <FacilityCardList {...listProps} />
        </div>
      </div>
    );
  }

  const goToOffset = (nextOffset: number) => updateSearch({ pageOffset: Math.max(0, nextOffset) });

  return (
    <div className="space-y-6">
      <TopBar
        title={plan?.name ?? (planQuery.isLoading ? "" : "-")}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: plansTitle, to: pmFieldPlansPath() },
          { label: plan?.name ?? fieldPlanId },
        ]}
      />

      <FacilityToolbar
        filters={
          <FacilityFilterPopover
            districtOptions={districtOptions}
            blockOptions={blockOptions}
            statusOptions={statusOptions}
            filters={filters}
            onChange={changeFilter}
          />
        }
        search={searchText}
        onSearchChange={(value) => updateSearch({ search: value || undefined, pageOffset: 0 })}
        canClear={canClear}
        onClearAll={() => updateSearch({ district: undefined, block: undefined, status: undefined, pageOffset: 0 })}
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
