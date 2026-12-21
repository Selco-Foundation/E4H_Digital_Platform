import { employeeHomePath, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Pagination, Skeleton, TopBar } from "@/ui";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { InstallationPlanSearch } from "../../components/inbox/InstallationPlanSearch";
import { InstallationPlanCardList } from "../../components/inbox/InstallationPlanCardList";
import { InstallationPlanTable } from "../../components/inbox/InstallationPlanTable";
import { useInstallationPlans } from "../../hooks/use-installation-plans";
import type { InstallationPlansRouteSearch } from "../../routes";
import { hasIrAccess } from "../../utils/access";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page. Hidden here so the shared Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

export function InstallationPlanInbox() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed search API; read/write the current route's search loosely instead.
  const search = useSearch({ strict: false }) as InstallationPlansRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: InstallationPlansRouteSearch) => InstallationPlansRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const pageOffset = search.pageOffset ?? 0;
  const pageSize = PAGE_SIZE;
  const { data, isLoading, isError } = useInstallationPlans({
    searchText: search.search,
    pageOffset,
    pageSize,
  });

  if (!hasIrAccess(user?.roles)) {
    return null;
  }

  const plans = data?.plans ?? [];
  const title = translateOr(t, "QC_INSTALLATION_PLANS", "Installation Plans");

  const goToOffset = (nextOffset: number) => {
    void navigate({ search: (prev) => ({ ...prev, pageOffset: Math.max(0, nextOffset) }), replace: true });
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
    list = emptyMessage(translateOr(t, "CS_NO_FIELD_PLANS_FOUND", "No installation plans found"));
  } else {
    // Phones get one card per plan instead of the wide table.
    list = (
      <>
        <div className="hidden md:block">
          <InstallationPlanTable plans={plans} />
        </div>
        <div className="md:hidden">
          <InstallationPlanCardList plans={plans} />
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

      <InstallationPlanSearch
        search={search.search ?? ""}
        onSearchChange={(value) => {
          // A new search starts again from the first page.
          void navigate({
            search: (prev) => ({ ...prev, search: value || undefined, pageOffset: 0 }),
            replace: true,
          });
        }}
      />

      {list}

      <div className={NO_PAGE_SIZE}>
        <Pagination
          currentPage={Math.floor(pageOffset / pageSize)}
          totalRecords={data?.totalCount ?? 0}
          pageSizeLimit={pageSize}
          onNextPage={() => goToOffset(pageOffset + pageSize)}
          onPrevPage={() => goToOffset(pageOffset - pageSize)}
          onPageChange={(page) => goToOffset(page * pageSize)}
          onPageSizeChange={() => undefined}
        />
      </div>
    </div>
  );
}
