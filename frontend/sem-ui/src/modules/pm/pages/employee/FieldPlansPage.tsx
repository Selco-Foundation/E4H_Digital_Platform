import { employeeHomePath, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Pagination, Skeleton, TopBar } from "@/ui";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ListSearch } from "../../components/ListSearch";
import { PlanCardList } from "../../components/project/PlanCardList";
import { PlanTable } from "../../components/project/PlanTable";
import { useFieldPlans } from "../../hooks/use-field-plans";
import type { FieldPlansRouteSearch } from "../../routes";
import type { PlanListItem } from "../../types/plan";
import { hasPmAccess } from "../../utils/access";
import { pmFieldPlanFacilitiesPath } from "../../utils/paths";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page. Hidden here so the shared Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

/** Every field plan, searchable by name; a plan opens its facilities. */
export function FieldPlansPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed search API; read/write the current route's search loosely instead.
  const search = useSearch({ strict: false }) as FieldPlansRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: FieldPlansRouteSearch) => FieldPlansRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const { pageOffset } = search;
  const { data, isLoading, isError } = useFieldPlans({
    searchText: search.search,
    pageOffset,
    pageSize: PAGE_SIZE,
  });

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  const plans = data?.plans ?? [];
  const title = translateOr(t, "ES_PM_FIELD_PLANS", "Field Plans");
  const statusLabel = translateOr(t, "ES_PM_FIELD_PLAN_STATUS", "Field Plan Status");
  const linkFor = (plan: PlanListItem) => ({ to: pmFieldPlanFacilitiesPath(plan.id) });

  const updateSearch = (next: Partial<FieldPlansRouteSearch>) => {
    void navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });
  };

  const emptyMessage = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let list;
  if (isLoading) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (isError) {
    list = emptyMessage(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (plans.length === 0) {
    list = emptyMessage(translateOr(t, "ES_PM_NO_FIELD_PLANS_FOUND", "No field plans found"));
  } else {
    // Phones get one card per plan instead of the wide table.
    list = (
      <>
        <div className="hidden md:block">
          <PlanTable
            kind="field"
            plans={plans}
            nameLabel={translateOr(t, "ES_PM_FIELD_PLAN_NAME", "Field Plan Name")}
            statusLabel={statusLabel}
            linkFor={linkFor}
          />
        </div>
        <div className="md:hidden">
          <PlanCardList kind="field" plans={plans} statusLabel={statusLabel} linkFor={linkFor} />
        </div>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: title },
        ]}
      />

      {/* A plan's name; installation-ui searches 500ms after typing stops. */}
      <ListSearch
        label={translateOr(t, "ES_PM_SEARCH_FIELD_PLAN", "Search Field Plan")}
        debounceMs={500}
        search={search.search ?? ""}
        onSearchChange={(value) => {
          // A new search starts again from the first page.
          updateSearch({ search: value || undefined, pageOffset: 0 });
        }}
        onClear={() => updateSearch({ search: undefined, pageOffset: 0 })}
      />

      {list}

      <div className={NO_PAGE_SIZE}>
        <Pagination
          currentPage={Math.floor(pageOffset / PAGE_SIZE)}
          totalRecords={data?.totalCount ?? 0}
          pageSizeLimit={PAGE_SIZE}
          onNextPage={() => updateSearch({ pageOffset: pageOffset + PAGE_SIZE })}
          onPrevPage={() => updateSearch({ pageOffset: Math.max(0, pageOffset - PAGE_SIZE) })}
          onPageChange={(page) => updateSearch({ pageOffset: page * PAGE_SIZE })}
          onPageSizeChange={() => undefined}
        />
      </div>
    </div>
  );
}
