import { employeeHomePath, translateOr, useRouteFilters, useTranslate } from "@/shared";
import { Button, DownloadIcon, FilterBar, LoadingCard, MessageCard, PlusIcon, TopBar, UploadIcon, toast } from "@/ui";
import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { AddFacilityDialog } from "../../components/facility/AddFacilityDialog";
import { FacilityFilters } from "../../components/list/FacilityFilters";
import { FacilityTable } from "../../components/list/FacilityTable";
import { TablePagination } from "../../components/TablePagination";
import { FA_SEARCH_DEBOUNCE_MS } from "../../constants/config";
import { useFacilities } from "../../hooks/use-facilities";
import { useExportFacilities } from "../../hooks/use-facility-files";
import { blobErrorText } from "../../utils/fa-errors";
import type { FacilityListRouteSearch } from "../../utils/facility-list";
import { bulkAddPath } from "../../utils/paths";

/** Every facility the user looks after as a Facility Admin. */
export function FacilityListPage() {
  const { t } = useTranslate();
  const [filters, setFilters] = useRouteFilters<FacilityListRouteSearch>();
  const { search = "", state, district, block, facility, pageOffset, pageSize } = filters;
  const [isAdding, setIsAdding] = useState(false);
  const { data, isLoading, isError } = useFacilities(filters);
  const exportFacilities = useExportFacilities();
  const title = translateOr(t, "FACILITIES", "Facilities");

  const download = () => {
    exportFacilities.mutate(filters, {
      onError: async (error) => {
        const reason = await blobErrorText(error);
        toast.error(translateOr(t, "FA_FACILITY_DOWNLOAD_FAILED", "Failed to download facilities"), {
          description: reason ?? translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again."),
        });
      },
    });
  };

  let list;
  if (isLoading) {
    list = <LoadingCard />;
  } else if (isError) {
    list = <MessageCard>{translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}</MessageCard>;
  } else if (!data?.facilities.length) {
    list = (
      <MessageCard>
        {search
          ? translateOr(t, "FA_FACILITY_SEARCH_NO_MATCH", "No facilities match your search")
          : translateOr(t, "CS_NO_FACILITIES_FOUND", "No facilities found")}
      </MessageCard>
    );
  } else {
    list = <FacilityTable facilities={data.facilities} />;
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: translateOr(t, "CS_COMMON_FACILITIES", "Facilities") },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm">
              <Link to={bulkAddPath()}>
                <UploadIcon aria-hidden="true" />
                <span className="max-md:sr-only">{translateOr(t, "BULK_ADD", "Bulk Add")}</span>
              </Link>
            </Button>
            <Button type="button" size="sm" onClick={() => setIsAdding(true)}>
              <PlusIcon aria-hidden="true" />
              {translateOr(t, "ADD_FACILITY", "Add Facility")}
            </Button>
          </div>
        }
      />
      <AddFacilityDialog open={isAdding} onClose={() => setIsAdding(false)} />
      <FilterBar
        searchLabel={translateOr(t, "FA_FACILITY_SEARCH_PLACEHOLDER", "Name, HFR ID, NIN or PoC username")}
        searchPlaceholder={translateOr(
          t,
          "FA_FACILITY_SEARCH_PLACEHOLDER",
          "Name, HFR ID, NIN or PoC username",
        )}
        search={search}
        onSearchChange={(value) => setFilters({ search: value || undefined, pageOffset: 0 })}
        debounceMs={FA_SEARCH_DEBOUNCE_MS}
        searchOnEnter
        hasFilter={[state, district, block, facility].some((codes) => codes?.length)}
        onClear={() =>
          setFilters({
            search: undefined,
            state: undefined,
            district: undefined,
            block: undefined,
            facility: undefined,
            pageOffset: 0,
          })
        }
      >
        <FacilityFilters
          filters={{ state, district, block, facility }}
          onChange={(next) => setFilters({ ...next, pageOffset: 0 })}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          title={translateOr(
            t,
            "FA_DOWNLOAD_VISIBLE_FACILITIES_HINT",
            "Download every facility that matches the search and filters",
          )}
          loading={exportFacilities.isPending}
          onClick={download}
        >
          <DownloadIcon aria-hidden="true" />
          <span className="max-md:sr-only">{translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}</span>
        </Button>
      </FilterBar>
      {list}
      <TablePagination
        totalCount={data?.totalCount}
        pageOffset={pageOffset}
        pageSize={pageSize}
        onChange={setFilters}
      />
    </div>
  );
}
