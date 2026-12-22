import {
  employeeHomePath,
  extractApiErrorMessage,
  translateOr,
  useAuthStore,
  useBoundary,
  useTranslate,
} from "@/shared";
import { Button, Pagination, Skeleton, TopBar, toast } from "@/ui";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useState } from "react";
import { ConfirmBulkApproveDialog } from "../../components/activities/ConfirmBulkApproveDialog";
import {
  FacilityFilterPopover,
  type FacilityFilterKey,
  type FacilityFilters,
} from "../../components/activities/FacilityFilterPopover";
import { FacilityCardList } from "../../components/activities/FacilityCardList";
import { FacilityTable } from "../../components/activities/FacilityTable";
import { FacilityToolbar } from "../../components/activities/FacilityToolbar";
import { PlanInfoCard } from "../../components/activities/PlanInfoCard";
import { useBulkApproveFacilities } from "../../hooks/use-bulk-approve-facilities";
import {
  InstallationReportDownloadError,
  useDownloadInstallationReports,
} from "../../hooks/use-download-installation-reports";
import { useInstallationPlans } from "../../hooks/use-installation-plans";
import { useReviewFacilities } from "../../hooks/use-review-facilities";
import type { ReviewFacilitiesRouteSearch } from "../../routes";
import { hasIrAccess } from "../../utils/access";
import {
  blocksOfDistricts,
  FACILITY_STATUS_FILTER_CODES,
  isSelectableFacility,
  pruneBlocks,
  stateDistricts,
  toBoundaryQuery,
  toStatusQuery,
} from "../../utils/facility-filters";
import { installationReportsZipName, saveFile } from "../../utils/installation-report-zip";
import { irInstallationPlansPath } from "../../utils/paths";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page. Hidden here so the shared Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

interface Selection {
  /** The page and search the ticks were made on: other pages and searches start unticked. */
  scope: string;
  ids: string[];
  /** The header checkbox. */
  all: boolean;
}

/** A plan's installations: filter, search, bulk approve, and download the approved reports. */
export function ReviewFacilityWorklist() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed params and search; read them loosely instead.
  const { planId = "" } = useParams({ strict: false }) as { planId?: string };
  const search = useSearch({ strict: false }) as ReviewFacilitiesRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: ReviewFacilitiesRouteSearch) => ReviewFacilitiesRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const pageOffset = search.pageOffset ?? 0;
  const searchText = search.search ?? "";
  const filters: FacilityFilters = {
    district: search.district ?? [],
    block: search.block ?? [],
    status: search.status ?? [],
  };

  const planQuery = useInstallationPlans({ ids: planId ? [planId] : undefined });
  const plan = planQuery.data?.plans.find((item) => item.id === planId);
  const stateCode = plan?.stateBoundaryCode;
  const boundaryQuery = useBoundary(stateCode ? [stateCode] : []);
  const boundaries = boundaryQuery.data;

  const boundaryCodes = toBoundaryQuery(filters.district, filters.block, boundaries?.blocks);
  const statuses = toStatusQuery(filters.status);
  // A district pick needs its blocks before the search can be narrowed to them.
  const boundaryReady = !filters.district.length || Boolean(boundaries);

  const facilitiesQuery = useReviewFacilities({
    fieldPlanId: boundaryReady ? plan?.fieldPlanId : undefined,
    activityCode: plan?.activityCode,
    boundaryCodes,
    statuses,
    searchText: searchText || undefined,
    pageOffset,
    pageSize: PAGE_SIZE,
  });

  const scope = JSON.stringify([planId, searchText, pageOffset, filters]);
  const [selection, setSelection] = useState<Selection>({ scope, ids: [], all: false });
  const current = selection.scope === scope ? selection : { scope, ids: [], all: false };
  const [confirmOpen, setConfirmOpen] = useState(false);

  const bulkApprove = useBulkApproveFacilities();
  const downloadReports = useDownloadInstallationReports();

  if (!hasIrAccess(user?.roles)) {
    return null;
  }

  const facilities = facilitiesQuery.data?.facilities ?? [];
  const selectableIds = facilities.filter(isSelectableFacility).map((facility) => facility.id);
  const boundaryLabel = (code: string) => translateOr(t, `Boundary_${code}`, code);
  const plansTitle = translateOr(t, "QC_INSTALLATION_PLANS", "Installation Plans");

  const districtOptions = stateDistricts(boundaries?.districts, stateCode).map((district) => ({
    code: district.code,
    label: boundaryLabel(district.code),
  }));
  const blockOptions = blocksOfDistricts(boundaries?.blocks, filters.district).map((block) => ({
    code: block.code,
    label: boundaryLabel(block.code),
  }));
  const statusOptions = FACILITY_STATUS_FILTER_CODES.map((code) => ({
    code,
    label: translateOr(t, `CS_${code}`, code),
  }));

  const updateSearch = (patch: Partial<ReviewFacilitiesRouteSearch>) => {
    void navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  };

  // A changed filter or search starts again from the first page.
  const changeFilter = (key: FacilityFilterKey, codes: string[]) => {
    const next: FacilityFilters = { ...filters, [key]: codes };
    if (key === "district") {
      next.block = pruneBlocks(filters.block, boundaries?.blocks, codes);
    }
    updateSearch({
      district: next.district.length ? next.district : undefined,
      block: next.block.length ? next.block : undefined,
      status: next.status.length ? next.status : undefined,
      pageOffset: 0,
    });
  };

  const canClear = Boolean(filters.district.length || filters.block.length || filters.status.length);

  const runBulkApprove = () => {
    bulkApprove.mutate(
      {
        isAllSelected: current.all,
        activityFacilityIds: current.ids,
        fieldPlanId: plan?.fieldPlanId,
        activityId: plan?.activityId,
        searchText: searchText || undefined,
        boundaryCodes,
        statuses,
      },
      {
        onSuccess: (result) => {
          setConfirmOpen(false);
          setSelection({ scope, ids: [], all: false });
          if (result.outcome === "success") {
            toast.success(translateOr(t, "QC_BULK_APPROVE_SUCCESS", "Installations approved"));
          } else if (result.outcome === "partial") {
            // A 207: some were approved and some weren't, so neither success nor failure.
            toast.warning(
              `${translateOr(t, "QC_BULK_APPROVE_PARTIAL_SUCCESS", "Some installations could not be approved")} (${result.failedCount} ${translateOr(t, "QC_BULK_APPROVE_FAILED_COUNT", "failed")})`,
            );
          } else {
            toast.error(translateOr(t, "QC_BULK_APPROVE_FAILED", "Failed to approve installations"));
          }
        },
        onError: (error) => {
          setConfirmOpen(false);
          toast.error(translateOr(t, "QC_BULK_APPROVE_FAILED", "Failed to approve installations"), {
            description:
              extractApiErrorMessage(error) ??
              translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again."),
          });
        },
      },
    );
  };

  const runDownload = () => {
    const fieldPlanId = plan?.fieldPlanId;
    if (!fieldPlanId) return;
    downloadReports.mutate(fieldPlanId, {
      onSuccess: (zip) => {
        if (!zip) {
          toast.warning(
            translateOr(
              t,
              "QC_NO_APPROVED_INSTALLATION_REPORTS",
              "No approved installation reports are available for this plan.",
            ),
          );
          return;
        }
        saveFile(zip, installationReportsZipName(fieldPlanId));
      },
      onError: (error) => {
        const apiMessage = error instanceof InstallationReportDownloadError ? undefined : extractApiErrorMessage(error);
        toast.error(
          translateOr(
            t,
            "COMMON_INSTALLATION_REPORT_DOWNLOAD_FAILED",
            "Unable to download installation reports. Please try again.",
          ),
          apiMessage ? { description: apiMessage } : undefined,
        );
      },
    });
  };

  const emptyMessage = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  const planMissing = planQuery.isSuccess && !plan;
  const loading = planQuery.isLoading || (Boolean(plan?.fieldPlanId) && facilitiesQuery.isPending);

  let list;
  if (planQuery.isError || facilitiesQuery.isError) {
    list = emptyMessage(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (planMissing) {
    list = emptyMessage(translateOr(t, "CS_NO_FIELD_PLANS_FOUND", "No installation plans found"));
  } else if (loading) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (facilities.length === 0) {
    list = emptyMessage(translateOr(t, "CS_NO_FACILITIES_FOUND", "No facilities found"));
  } else {
    const selectionProps = {
      planId,
      facilities,
      selectedIds: current.ids,
      allSelected: current.all,
      onToggleAll: (checked: boolean) => setSelection({ scope, ids: checked ? selectableIds : [], all: checked }),
      onToggleOne: (id: string, checked: boolean) => {
        // Unticking one row after "all" keeps the page's other rows ticked, and stops meaning "all".
        const base = current.all ? selectableIds : current.ids;
        setSelection({
          scope,
          ids: checked ? [...base.filter((value) => value !== id), id] : base.filter((value) => value !== id),
          all: false,
        });
      },
    };
    const hasSelection = current.all || current.ids.length > 0;
    let countSuffix = "";
    if (current.all) {
      countSuffix = ` (${translateOr(t, "CORE_COMMON_ALL", "All")})`;
    } else if (current.ids.length > 0) {
      countSuffix = ` (${current.ids.length})`;
    }
    // Phones get one card per installation instead of the wide table; both share one selection.
    // The design's table card: 24px 16px padding, the approve button (Medium) under the table on
    // the right, 9px below it. Phones keep the cards on the page and the button under them.
    list = (
      <div className="flex flex-col items-end gap-[9px] md:rounded-xl md:bg-neutral-25 md:px-4 md:py-6 md:shadow-default">
        <div className="hidden w-full md:block">
          <FacilityTable {...selectionProps} />
        </div>
        <div className="w-full md:hidden">
          <FacilityCardList {...selectionProps} />
        </div>
        <Button
          type="button"
          size="lg"
          disabled={!hasSelection}
          loading={bulkApprove.isPending}
          onClick={() => setConfirmOpen(true)}
          className="tabular-nums"
        >
          {translateOr(t, "QC_APPROVE_SELECTED", "Approve Selected")}
          {countSuffix}
        </Button>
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
          { label: plansTitle, to: irInstallationPlansPath() },
          { label: plan?.name ?? planId },
        ]}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!plan?.fieldPlanId || downloadReports.isPending}
            aria-busy={downloadReports.isPending}
            onClick={runDownload}
          >
            <Download aria-hidden="true" />
            {downloadReports.isPending
              ? translateOr(t, "QC_DOWNLOADING_REPORTS", "Downloading...")
              : translateOr(t, "COMMON_DOWNLOAD_REPORTS", "Download Reports")}
          </Button>
        }
      />

      <PlanInfoCard plan={plan} />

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

      <ConfirmBulkApproveDialog
        open={confirmOpen}
        count={current.ids.length}
        allSelected={current.all}
        isSubmitting={bulkApprove.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={runBulkApprove}
      />
    </div>
  );
}
