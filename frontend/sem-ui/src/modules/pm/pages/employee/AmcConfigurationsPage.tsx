import { employeeHomePath, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Pagination, Skeleton, TopBar } from "@/ui";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { ListSearch } from "../../components/ListSearch";
import { AmcConfigurationCardList } from "../../components/amc-configurations/AmcConfigurationCardList";
import { AmcConfigurationTable } from "../../components/amc-configurations/AmcConfigurationTable";
import { useAmcConfigurations } from "../../hooks/use-amc-configurations";
import type { AmcConfigurationsRouteSearch } from "../../routes";
import { hasPmAccess } from "../../utils/access";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page, as the other PM lists. Hidden here so the shared
// Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

/**
 * Every facility under AMC, one row each, searchable by facility or project (installation-ui's list
 * has no search); a row opens its visits.
 */
export function AmcConfigurationsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed search API; read/write the current route's search loosely instead.
  const search = useSearch({ strict: false }) as AmcConfigurationsRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: AmcConfigurationsRouteSearch) => AmcConfigurationsRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const { pageOffset } = search;
  const { data, isLoading, isError } = useAmcConfigurations({
    searchText: search.search,
    pageOffset,
    pageSize: PAGE_SIZE,
  });

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  const configurations = data?.configurations ?? [];
  const title = translateOr(t, "PM_LABEL_AMCS", "AMCs");
  const updateSearch = (next: Partial<AmcConfigurationsRouteSearch>) => {
    void navigate({ search: (prev) => ({ ...prev, ...next }), replace: true });
  };
  const goToOffset = (offset: number) => updateSearch({ pageOffset: offset });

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
  } else if (configurations.length === 0) {
    list = emptyMessage(translateOr(t, "PM_NO_AMC_CONFIGURATIONS_FOUND", "No AMCs found"));
  } else {
    // Phones get one card per facility instead of the wide table.
    list = (
      <>
        <div className="hidden md:block">
          <AmcConfigurationTable configurations={configurations} />
        </div>
        <div className="md:hidden">
          <AmcConfigurationCardList configurations={configurations} />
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

      {/* A facility's name, or a project's name or number; searches 500ms after typing stops, as the
          other PM lists. */}
      <ListSearch
        label={translateOr(t, "ES_PM_SEARCH_AMC", "Search Facility or Project")}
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
          onNextPage={() => goToOffset(pageOffset + PAGE_SIZE)}
          onPrevPage={() => goToOffset(Math.max(0, pageOffset - PAGE_SIZE))}
          onPageChange={(page) => goToOffset(page * PAGE_SIZE)}
          onPageSizeChange={() => undefined}
        />
      </div>
    </div>
  );
}
