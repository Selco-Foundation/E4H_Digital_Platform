import { employeeHomePath, translateOr, useTranslate, useRouteFilters } from "@/shared";
import { Button, CheckboxDropdown, Pagination, PlusIcon, TopBar, FilterBar, LoadingCard, MessageCard } from "@/ui";
import { useState } from "react";
import { ORG_SEARCH_DEBOUNCE_MS } from "../../constants/config";
import { OrganisationFormDialog } from "../../components/organisation/OrganisationFormDialog";
import { OrganisationTable } from "../../components/organisation/OrganisationTable";
import { orgStatusLabel } from "../../components/OrgStatusBadge";
import { useOrgStatusCodes } from "../../hooks/use-org-status-codes";
import { useOrganisations } from "../../hooks/use-organisations";
import type { OrgType } from "../../types/organisation";
import type { OrgListRouteSearch } from "../../utils/route-search";

/** The platform and vendor lists, which differ only by organisation type. */
function OrganisationListPage({ orgType }: { orgType: OrgType }) {
  const { t } = useTranslate();
  const [filters, setFilters] = useRouteFilters<OrgListRouteSearch>();
  const { search = "", status = "", pageOffset, pageSize } = filters;
  const [isAdding, setIsAdding] = useState(false);
  const { data: statusCodes = [] } = useOrgStatusCodes();
  const { data, isLoading, isError } = useOrganisations({ orgType, searchText: search, status, pageOffset, pageSize });

  const title =
    orgType === "PLATFORM"
      ? translateOr(t, "ORG_PLATFORM_ORGANIZATIONS", "Platform Organisations")
      : translateOr(t, "ORG_VENDOR_ORGANIZATIONS", "Vendor Organisations");

  let list;
  if (isLoading) {
    list = <LoadingCard />;
  } else if (isError) {
    list = <MessageCard>{translateOr(t, "ORG_FETCH_FAILED", "Unable to load organisations")}</MessageCard>;
  } else if (!data?.organisations.length) {
    list = (
      <MessageCard>
        {search || status
          ? translateOr(t, "ORG_NO_SEARCH_RESULTS", "No organisations match your search")
          : translateOr(t, "CS_NO_ORGANIZATIONS_FOUND", "No organisations found")}
      </MessageCard>
    );
  } else {
    list = <OrganisationTable organisations={data.organisations} />;
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: title },
        ]}
        actions={
          <Button type="button" size="sm" onClick={() => setIsAdding(true)}>
            <PlusIcon aria-hidden="true" />
            {orgType === "PLATFORM"
              ? translateOr(t, "ADD_PLATFORM_ORG", "Add Platform Organisation")
              : translateOr(t, "ADD_VENDOR_ORG", "Add Vendor Organisation")}
          </Button>
        }
      />
      <OrganisationFormDialog open={isAdding} onOpenChange={setIsAdding} orgType={orgType} />
      <FilterBar
        searchLabel={translateOr(t, "ORG_SEARCH_NAME_OR_CODE", "Organisation name or code")}
        searchPlaceholder={translateOr(t, "ORG_SEARCH_NAME_OR_CODE_PLACEHOLDER", "Search by name or code")}
        search={search}
        onSearchChange={(value) => setFilters({ search: value || undefined, pageOffset: 0 })}
        debounceMs={ORG_SEARCH_DEBOUNCE_MS}
        hasFilter={Boolean(status)}
        onClear={() => setFilters({ search: undefined, status: undefined, pageOffset: 0 })}
      >
        <CheckboxDropdown
          label={translateOr(t, "ORGANIZATION_STATUS", "Status")}
          single
          fitOptions
          options={statusCodes.map((code) => ({ value: code, label: orgStatusLabel(t, code) }))}
          selected={status ? [status] : []}
          onChange={([code]) => setFilters({ status: code, pageOffset: 0 })}
          emptyText={translateOr(t, "ES_COMMON_NO_OPTIONS", "No options found")}
        />
      </FilterBar>
      {list}
      {data?.totalCount ? (
        <Pagination
          currentPage={Math.floor(pageOffset / pageSize)}
          totalRecords={data.totalCount}
          pageSizeLimit={pageSize}
          onNextPage={() => setFilters({ pageOffset: pageOffset + pageSize })}
          onPrevPage={() => setFilters({ pageOffset: Math.max(0, pageOffset - pageSize) })}
          onPageChange={(page) => setFilters({ pageOffset: page * pageSize })}
          onPageSizeChange={(size) => setFilters({ pageSize: size, pageOffset: 0 })}
        />
      ) : null}
    </div>
  );
}

export function PlatformOrganisationListPage() {
  // Keyed so moving between the two lists starts each with its own search box and form.
  return <OrganisationListPage key="PLATFORM" orgType="PLATFORM" />;
}

export function VendorOrganisationListPage() {
  return <OrganisationListPage key="VENDOR" orgType="VENDOR" />;
}
