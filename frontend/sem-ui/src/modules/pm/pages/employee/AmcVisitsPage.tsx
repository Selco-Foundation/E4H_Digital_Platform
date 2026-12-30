import { employeeHomePath, translateOr, useAuthStore, useTranslate } from "@/shared";
import { FacilityToolbar, Pagination, Skeleton, TopBar } from "@/ui";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { AssessmentFilterPopover } from "../../components/assessment-details/AssessmentFilterPopover";
import { AmcVisitCardList, AmcVisitTable, amcVisitStatusLabel } from "../../components/amc-visits/AmcVisitTable";
import { useAmcConfigurationItem } from "../../hooks/use-amc-configurations";
import { useAmcVisits } from "../../hooks/use-amc-visits";
import type { AmcVisitsRouteSearch } from "../../routes";
import type { AmcVisitListItem } from "../../types/amc-visit";
import { hasPmAccess } from "../../utils/access";
import { AMC_VISIT_STATUS_FILTER_CODES } from "../../utils/amc-visits";
import { pmAmcConfigurationsPath, pmAmcVisitDetailsPath } from "../../utils/paths";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page, as the other PM lists. Hidden here so the shared
// Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

/**
 * One facility's AMC visits: filter by status and search, as installation-ui; a visit opens its
 * details. Unlike installation-ui, which opens on Pending Approval, it opens on every visit, as the
 * other PM lists open unfiltered.
 */
export function AmcVisitsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed params and search; read them loosely instead.
  const { configurationId = "" } = useParams({ strict: false }) as { configurationId?: string };
  const search = useSearch({ strict: false }) as AmcVisitsRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: AmcVisitsRouteSearch) => AmcVisitsRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const pageOffset = search.pageOffset ?? 0;
  const searchText = search.search ?? "";
  const statuses = search.status ?? [];

  const configurationQuery = useAmcConfigurationItem(configurationId || undefined);
  const configuration = configurationQuery.data;
  const visitsQuery = useAmcVisits({
    configurationId: configurationId || undefined,
    statuses,
    searchText: searchText || undefined,
    pageOffset,
    pageSize: PAGE_SIZE,
  });

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  const visits = visitsQuery.data?.visits ?? [];
  const amcsTitle = translateOr(t, "PM_LABEL_AMCS", "AMCs");
  const facilityName = configuration?.facilityName ?? (configurationQuery.isLoading ? "" : "-");

  const updateSearch = (patch: Partial<AmcVisitsRouteSearch>) => {
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  };

  const statusFilter = {
    key: "status" as const,
    label: translateOr(t, "CORE_COMMON_STATUS", "Status"),
    options: AMC_VISIT_STATUS_FILTER_CODES.map((code) => ({ code, label: amcVisitStatusLabel(t, code) })),
  };

  // A changed filter starts again from the first page.
  const changeStatuses = (codes: string[]) => {
    updateSearch({ status: codes.length ? codes : undefined, pageOffset: 0 });
  };

  const emptyMessage = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let list;
  if (configurationQuery.isError || visitsQuery.isError) {
    list = emptyMessage(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (configurationQuery.isSuccess && !configuration) {
    list = emptyMessage(translateOr(t, "PM_NO_AMC_CONFIGURATIONS_FOUND", "No AMCs found"));
  } else if (visitsQuery.isPending) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (visits.length === 0) {
    list = emptyMessage(translateOr(t, "CS_NO_VISITS_FOUND", "No visits found"));
  } else {
    const listProps = {
      visits,
      rowPath: (visit: AmcVisitListItem) => pmAmcVisitDetailsPath(configurationId, visit.id),
    };
    // Phones get one card per visit instead of the wide table.
    list = (
      <>
        <div className="hidden md:block">
          <AmcVisitTable {...listProps} />
        </div>
        <div className="md:hidden">
          <AmcVisitCardList {...listProps} />
        </div>
      </>
    );
  }

  const goToOffset = (nextOffset: number) => updateSearch({ pageOffset: Math.max(0, nextOffset) });

  return (
    <div className="space-y-6">
      <TopBar
        title={facilityName}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: amcsTitle, to: pmAmcConfigurationsPath() },
          { label: configuration?.facilityName ?? configurationId },
        ]}
      />

      <FacilityToolbar
        filters={
          <AssessmentFilterPopover
            categories={[statusFilter]}
            filters={{ status: statuses }}
            onChange={(_key, codes) => changeStatuses(codes)}
          />
        }
        search={searchText}
        onSearchChange={(value) => updateSearch({ search: value || undefined, pageOffset: 0 })}
        canClear={statuses.length > 0}
        onClearAll={() => updateSearch({ status: undefined, pageOffset: 0 })}
      />

      {list}

      <div className={NO_PAGE_SIZE}>
        <Pagination
          currentPage={Math.floor(pageOffset / PAGE_SIZE)}
          totalRecords={visitsQuery.data?.totalCount ?? 0}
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
