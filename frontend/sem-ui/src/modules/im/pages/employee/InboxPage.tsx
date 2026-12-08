import {
  contextPath,
  employeeHomePath,
  translateOr,
  useAuthStore,
  useTranslate,
} from "@/shared";
import { Button, Pagination, Skeleton } from "@/ui";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { PageHeader } from "../../components/common/PageHeader";
import { InboxToolbar } from "../../components/inbox/InboxToolbar";
import { TicketCardList } from "../../components/inbox/TicketCardList";
import { TicketTable } from "../../components/inbox/TicketTable";
import { useTicketColumns } from "../../components/inbox/ticket-columns";
import { useImInboxData } from "../../hooks/use-im-inbox-summary";
import type { InboxRouteSearch } from "../../routes";
import type { InboxRow } from "../../types/inbox";
import { canCreateIncident } from "../../utils/access";
import {
  buildInboxStatusOptions,
  selectedStatusOptionCodes,
  statusesForOptionCodes,
} from "../../utils/inbox-status-options";

function splitCodes(value: string | undefined): string[] {
  return value ? value.split(",").filter(Boolean) : [];
}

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
  const pageSize = search.pageSize ?? 10;
  // No view tabs for now: each role gets its default view (assigned to me for roles with their own
  // inbox work, all for the rest), chosen in useImInboxData.
  const selectedStatuses = splitCodes(filters?.pgrQuery?.applicationStatus);

  const { data, isLoading, isError } = useImInboxData({
    filters,
    limit: pageSize,
    offset: pageOffset,
    applicationNumber: search.search,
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

  const handleStatusChange = (codes: string[]) => {
    const statuses = statusesForOptionCodes(statusOptions, codes);
    const otherQuery = Object.fromEntries(
      Object.entries(filters?.pgrQuery ?? {}).filter(([key]) => key !== "applicationStatus"),
    );
    const pgrQuery = statuses.length
      ? { ...otherQuery, applicationStatus: statuses.join(",") }
      : otherQuery;
    updateSearch({ filter: { ...filters, pgrQuery } });
  };

  const canClear = Boolean(search.search) || selectedStatuses.length > 0;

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
    <div className="space-y-4 md:space-y-6">
      <PageHeader
        title={translateOr(t, "ES_IM_ALL_TICKETS", "All Tickets")}
        breadcrumbs={[
          { label: translateOr(t, "CS_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: translateOr(t, "IM_VIEW_ALL_TICKETS", "View all tickets") },
        ]}
        actions={
          canCreateIncident(user?.roles) ? (
            <Button asChild className="h-10 gap-2 rounded-lg px-4 text-body-11">
              <Link to={`${basePath}/incident/create`}>
                <Plus className="size-5" aria-hidden="true" />
                {translateOr(t, "IM_RAISE_TICKET", "Raise Ticket")}
              </Link>
            </Button>
          ) : null
        }
      />

      <InboxToolbar
        search={search.search ?? ""}
        onSearchChange={(value) => updateSearch({ search: value || undefined })}
        statusOptions={statusOptions.map((option) => {
          const label = translateOr(t, `CS_COMMON_${option.code}`, option.code);
          return { value: option.code, label: option.count ? `${label} (${option.count})` : label };
        })}
        selectedStatusCodes={selectedStatusOptionCodes(statusOptions, selectedStatuses)}
        onStatusChange={handleStatusChange}
        canClear={canClear}
        onClearAll={() => updateSearch({ filter: undefined, search: undefined })}
      />

      {list}

      <Pagination
        currentPage={Math.floor(pageOffset / pageSize)}
        totalRecords={totalRecords}
        pageSizeLimit={pageSize}
        onNextPage={() => goToOffset(pageOffset + pageSize)}
        onPrevPage={() => goToOffset(pageOffset - pageSize)}
        onPageChange={(page) => goToOffset(page * pageSize)}
        onPageSizeChange={(size) =>
          void navigate({
            search: (prev) => ({ ...prev, pageSize: size, pageOffset: 0 }),
            replace: true,
          })
        }
      />
    </div>
  );
}
