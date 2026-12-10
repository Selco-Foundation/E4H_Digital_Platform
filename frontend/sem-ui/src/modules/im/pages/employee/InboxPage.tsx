import {
  contextPath,
  employeeHomePath,
  translateOr,
  useAuthStore,
  useTranslate,
} from "@/shared";
import { Button, Pagination, Skeleton, TopBar } from "@/ui";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { UnderlineTabs } from "../../components/common/UnderlineTabs";
import { InboxFilterPopover } from "../../components/inbox/InboxFilterPopover";
import { InboxToolbar } from "../../components/inbox/InboxToolbar";
import { TicketCardList } from "../../components/inbox/TicketCardList";
import { TicketTable } from "../../components/inbox/TicketTable";
import { useTicketColumns } from "../../components/inbox/ticket-columns";
import { useImInboxData } from "../../hooks/use-im-inbox-summary";
import type { InboxRouteSearch } from "../../routes";
import type { ReporterType } from "../../constants/inbox";
import type { ImInboxFilters, InboxRow } from "../../types/inbox";
import {
  canCreateIncident,
  defaultReporterType,
  defaultsToAssignedToMe,
  isFacilityUser,
} from "../../utils/access";
import { setInboxFilter, splitCodes, type InboxFilterKey } from "../../utils/inbox-filter-options";
import {
  buildInboxStatusOptions,
  selectedStatusOptionCodes,
  statusesForOptionCodes,
} from "../../utils/inbox-status-options";

type AssignmentTab = "ASSIGNED_TO_ME" | "ASSIGNED_TO_ALL";

// Written out in full so Tailwind finds them.
const PHONE_TOP_BAR =
  "max-md:[&_h1]:sr-only max-md:[&_[data-slot=breadcrumb-separator]>svg]:hidden max-md:[&_[data-slot=breadcrumb-separator]]:after:content-['/']";
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

export function InboxPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const basePath = `/${contextPath()}/employee/im`;

  // The inbox route's path is computed at runtime via contextPath(), so there's no static `Route`
  // export for the fully-typed search API; read/write the current route's search loosely instead.
  const search = useSearch({ strict: false }) as InboxRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: InboxRouteSearch) => InboxRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const filters = search.filter;
  const pageOffset = search.pageOffset ?? 0;
  // Fixed: the page-size control is gone, so an old ?pageSize= link can't strand the list.
  const pageSize = 10;
  const defaultAssignedToMe = defaultsToAssignedToMe(user?.roles);
  const assignedToMe = filters?.wfFilters?.assignedToMe ?? defaultAssignedToMe;
  const selectedStatuses = splitCodes(filters?.pgrQuery?.applicationStatus);
  // Facility users pick who raised the ticket instead of whose desk it's on.
  const showReporterTabs = isFacilityUser(user?.roles);
  const defaultReporter = defaultReporterType(user?.roles);
  const reporterType = (filters?.pgrQuery?.reporterType ?? defaultReporter) as ReporterType | undefined;

  const { data, isLoading, isError } = useImInboxData({
    filters,
    limit: pageSize,
    offset: pageOffset,
    // Ticket numbers are upper case (KA-...) and the search matches case exactly, so "ka" finds them too.
    applicationNumber: search.search?.toUpperCase(),
    ...(search.nearing === "1" ? { nearingSLA: true } : {}),
  });
  const rows = data?.combinedRes ?? [];
  const totalRecords = data?.total ?? 0;

  const columns = useTicketColumns();
  const statusOptions = buildInboxStatusOptions(data?.statusArray);
  const detailsPath = (row: InboxRow) =>
    `${basePath}/complaint/details/${row.incidentId}/${row.tenantId}`;

  /** Any change to what is listed starts again from the first page. */
  const updateSearch = (patch: Partial<InboxRouteSearch>) => {
    void navigate({ search: (prev) => ({ ...prev, ...patch, pageOffset: 0 }), replace: true });
  };

  const goToOffset = (nextOffset: number) => {
    void navigate({
      search: (prev) => ({ ...prev, pageOffset: Math.max(0, nextOffset) }),
      replace: true,
    });
  };

  const handleTabChange = (tab: AssignmentTab) => {
    const next: ImInboxFilters = {
      ...filters,
      wfFilters: { ...filters?.wfFilters, assignedToMe: tab === "ASSIGNED_TO_ME" },
    };
    updateSearch({ filter: next });
  };

  const handleReporterTabChange = (tab: ReporterType) => {
    updateSearch({ filter: { ...filters, pgrQuery: { ...filters?.pgrQuery, reporterType: tab } } });
  };

  const handleFilterChange = (key: InboxFilterKey, codes: string[]) => {
    updateSearch({ filter: { ...filters, pgrQuery: setInboxFilter(filters?.pgrQuery, key, codes) } });
  };

  const handleStatusChange = (codes: string[]) => {
    handleFilterChange("applicationStatus", statusesForOptionCodes(statusOptions, codes));
  };

  const canClear =
    Boolean(search.search) ||
    // Any filter but the reporter tab, which is compared with its default below.
    Object.keys(filters?.pgrQuery ?? {}).some((key) => key !== "reporterType") ||
    assignedToMe !== defaultAssignedToMe ||
    reporterType !== defaultReporter;

  const clearAll = () => updateSearch({ filter: undefined, search: undefined });
  const statusFilterOptions = statusOptions.map((option) => {
    const label = option.label
      ? translateOr(t, option.label.key, option.label.fallback)
      : translateOr(t, `CS_COMMON_${option.code}`, option.code);
    return { value: option.code, label, count: option.count || undefined };
  });
  const selectedStatusCodes = selectedStatusOptionCodes(statusOptions, selectedStatuses);

  const tabsLabel = translateOr(t, "IM_INBOX_VIEW", "Tickets to show");
  const tabs = showReporterTabs ? (
    <UnderlineTabs
      tabs={[
        { value: "HCR" as const, label: translateOr(t, "IM_BY_ME", "By Me") },
        { value: "CRM" as const, label: translateOr(t, "IM_BY_CRM", "By CRM") },
        { value: "RMS" as const, label: translateOr(t, "IM_BY_RMS", "By RMS") },
      ]}
      value={reporterType ?? "HCR"}
      onValueChange={handleReporterTabChange}
      ariaLabel={tabsLabel}
    />
  ) : (
    <UnderlineTabs
      tabs={[
        { value: "ASSIGNED_TO_ME" as const, label: translateOr(t, "ASSIGNED_TO_ME", "Assigned to me") },
        { value: "ASSIGNED_TO_ALL" as const, label: translateOr(t, "ASSIGNED_TO_ALL", "All") },
      ]}
      value={assignedToMe ? "ASSIGNED_TO_ME" : "ASSIGNED_TO_ALL"}
      onValueChange={handleTabChange}
      ariaLabel={tabsLabel}
    />
  );

  const emptyMessage = (text: string) => (
    <div className="rounded-xl border border-neutral-200 bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let list;
  if (isLoading) {
    list = (
      <div className="rounded-xl border border-neutral-200 bg-neutral-25 p-4 shadow-default">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (isError) {
    list = emptyMessage(
      translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"),
    );
  } else if (rows.length === 0) {
    list = emptyMessage(translateOr(t, "CS_INBOX_NOTHING_TO_SHOW", "No Tickets Found"));
  } else {
    list = (
      <>
        <div className="hidden md:block">
          <TicketTable rows={rows} columns={columns} detailsPath={detailsPath} />
        </div>
        <div className="md:hidden">
          <TicketCardList rows={rows} columns={columns} detailsPath={detailsPath} />
        </div>
      </>
    );
  }

  return (
    // Phones: 24px side margins (the shell gives 16px), as the mobile design.
    <div className="space-y-4 max-md:px-2 md:space-y-6">
      {/* Phones follow the mobile design without changing the shared TopBar: no page title on screen
          (kept for screen readers) and "Home / View all tickets" with a slash. */}
      <div className={PHONE_TOP_BAR}>
        <TopBar
          title={translateOr(t, "ES_IM_ALL_TICKETS", "All Tickets")}
          breadcrumbs={[
            { label: translateOr(t, "CS_COMMON_HOME", "Home"), to: employeeHomePath() },
            { label: translateOr(t, "IM_VIEW_ALL_TICKETS", "View all tickets") },
          ]}
          actions={
            canCreateIncident(user?.roles) ? (
              // The TopBar's small size, as tall as the language switcher beside it; phones get the
              // design's 16px label, which also makes it as wide as the design (137px).
              <Button asChild size="sm" className="max-lg:text-base">
                <Link to={`${basePath}/incident/create`}>
                  <Plus className="size-4" aria-hidden="true" />
                  {translateOr(t, "IM_RAISE_TICKET", "Raise Ticket")}
                </Link>
              </Button>
            ) : null
          }
        />
      </div>

      <InboxToolbar
        search={search.search ?? ""}
        onSearchChange={(value) => updateSearch({ search: value || undefined })}
        statusOptions={statusFilterOptions}
        selectedStatusCodes={selectedStatusCodes}
        onStatusChange={handleStatusChange}
        canClear={canClear}
        onClearAll={clearAll}
        filters={
          // Facility users filter by Status only; everyone else gets micro-ui's full filter set.
          showReporterTabs ? undefined : (
            <InboxFilterPopover
              pgrQuery={filters?.pgrQuery}
              statusOptions={statusFilterOptions}
              selectedStatusCodes={selectedStatusCodes}
              onStatusChange={handleStatusChange}
              onFilterChange={handleFilterChange}
              canClear={canClear}
              onClearAll={clearAll}
            />
          )
        }
      />

      {tabs}

      {list}

      {/* No "Items per Page": the list stays at 10 a page. Hidden here so the shared Pagination is unchanged. */}
      <div className={NO_PAGE_SIZE}>
        <Pagination
          currentPage={Math.floor(pageOffset / pageSize)}
          totalRecords={totalRecords}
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
