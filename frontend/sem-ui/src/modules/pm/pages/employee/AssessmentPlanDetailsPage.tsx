import {
  blocksOfDistricts,
  employeeHomePath,
  extractApiErrorMessage,
  pruneBlocks,
  translateOr,
  useAuthStore,
  useBoundary,
  useTranslate,
} from "@/shared";
import { Button, FacilityToolbar, Pagination, Skeleton, TopBar, toast } from "@/ui";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { Download, Pencil } from "lucide-react";
import { useState } from "react";
import {
  AssessmentActionDialog,
  CompleteAssessmentPlanDialog,
  ReasonRequiredDialog,
  type PendingAssessmentAction,
} from "../../components/assessment-details/AssessmentActionDialogs";
import {
  AssessmentFacilityCardList,
  AssessmentFacilityTable,
  type AssessmentFacilitySelection,
} from "../../components/assessment-details/AssessmentFacilityList";
import {
  AssessmentFilterPopover,
  type AssessmentFilterCategory,
} from "../../components/assessment-details/AssessmentFilterPopover";
import { AssessmentSummaryCard } from "../../components/assessment-details/AssessmentSummaryCard";
import {
  useAssessmentFacilities,
  useAssessmentPlanDetail,
  useBulkFacilityDecision,
  useCompleteAssessmentPlan,
  useExportAssessmentFacilities,
  useFacilityMasters,
} from "../../hooks/use-assessment-details";
import { useProject } from "../../hooks/use-project";
import type { AssessmentPlanDetailsRouteSearch } from "../../routes";
import type { AssessmentFilterKey, AssessmentFilters, AssessmentResult } from "../../types/assessment-details";
import { hasPmAccess } from "../../utils/access";
import {
  buildFacilityDecisions,
  canBulkAssignOnSite,
  canBulkMarkResult,
  canCompleteAssessmentPlan,
  evaluateMarkResultScenario,
  hasAssessmentFilters,
  isAssessmentPlanClosed,
  ONSITE_STATUS_CODES,
  pruneFacilityTypes,
  REMOTE_STATUS_CODES,
  RESULT_CODES,
  toAssessmentSummary,
  toFacilityFilterQuery,
  typesOfCategories,
} from "../../utils/assessment-details";
import {
  pmAssessmentFacilityPath,
  pmCreateAssessmentPlanPath,
  pmProjectFieldPlansPath,
  pmProjectsPath,
} from "../../utils/paths";
import { blobErrorMessage } from "../../utils/project-wizard";

const PAGE_SIZE = 10;
// No "Items per Page": the list stays at 10 a page. Hidden here so the shared Pagination is unchanged.
const NO_PAGE_SIZE = "[&_div:has(>label[for=pagination-page-size])]:hidden [&>div]:justify-end";

interface Selection {
  /** The page, search and filters the ticks were made on: any other starts unticked. */
  scope: string;
  ids: string[];
}

type SearchNavigate = (opts: {
  search: (prev: AssessmentPlanDetailsRouteSearch) => AssessmentPlanDetailsRouteSearch;
  replace?: boolean;
}) => Promise<void>;

/**
 * An assessment plan, as installation-ui's: its counts, then its facilities with their remote and
 * on-site assessments and results. Ticked facilities can be sent for an on-site assessment or given
 * a result; once every facility has one, the plan can be closed so a field plan can follow it.
 */
export function AssessmentPlanDetailsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed params and search; read them loosely instead.
  const { projectId = "", assessmentId = "" } = useParams({ strict: false }) as {
    projectId?: string;
    assessmentId?: string;
  };
  const search = useSearch({ strict: false }) as AssessmentPlanDetailsRouteSearch;
  const navigate = useNavigate();
  const navigateSearch = navigate as unknown as SearchNavigate;

  const pageOffset = search.pageOffset ?? 0;
  const searchText = search.search ?? "";
  const filters: AssessmentFilters = {
    category: search.category ?? [],
    facilityType: search.facilityType ?? [],
    district: search.district ?? [],
    block: search.block ?? [],
    remoteStatus: search.remoteStatus ?? [],
    onSiteStatus: search.onSiteStatus ?? [],
    result: search.result ?? [],
  };
  const filterQuery = toFacilityFilterQuery(filters);

  const allowed = hasPmAccess(user?.roles);
  const planQuery = useAssessmentPlanDetail(assessmentId || undefined);
  const plan = planQuery.data;
  const projectQuery = useProject(projectId || undefined);
  const geography = plan?.geographyDetails;
  const boundaryQuery = useBoundary(geography?.state ? [geography.state] : []);
  const mastersQuery = useFacilityMasters();

  const facilitiesQuery = useAssessmentFacilities({
    planId: plan ? plan.id : undefined,
    filters: filterQuery,
    searchText: searchText || undefined,
    pageOffset,
    pageSize: PAGE_SIZE,
  });

  const scope = JSON.stringify([assessmentId, searchText, pageOffset, filters]);
  const [selection, setSelection] = useState<Selection>({ scope, ids: [] });
  const selectedIds = selection.scope === scope ? selection.ids : [];
  const [pending, setPending] = useState<PendingAssessmentAction | null>(null);
  const [completeOpen, setCompleteOpen] = useState(false);

  const decide = useBulkFacilityDecision();
  const completePlan = useCompleteAssessmentPlan();
  const exportFacilities = useExportAssessmentFacilities();

  if (!allowed) {
    return null;
  }

  const somethingWrong = translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.");
  const closed = isAssessmentPlanClosed(plan);
  const facilities = facilitiesQuery.data?.facilities ?? [];
  const selected = facilities.filter((facility) => selectedIds.includes(facility.id));
  const masters = mastersQuery.data;

  // Only the districts and blocks the plan covers, as installation-ui offers them.
  const boundaryLabel = (code: string) => translateOr(t, `Boundary_${code}`, code);
  const planDistricts = (boundaryQuery.data?.districts ?? []).filter((district) =>
    geography?.districts?.includes(district.code),
  );
  const planBlocks = (boundaryQuery.data?.blocks ?? []).filter((block) => geography?.blocks?.includes(block.code));
  const typeName = (code: string) => masters?.types.find((type) => type.code === code)?.name ?? code;
  const statusOptions = (codes: string[]) =>
    codes.map((code) => ({ code, label: translateOr(t, `PM_ASSESSMENT_FACILITY_STATUS_${code}`, code) }));

  const filterCategories: AssessmentFilterCategory[] = [
    {
      key: "category",
      label: translateOr(t, "PM_ASSESSMENT_CATEGORY", "Category"),
      options: (masters?.categories ?? []).map((category) => ({
        code: category.code,
        label: category.name ?? category.code,
      })),
    },
    {
      key: "facilityType",
      label: translateOr(t, "PM_ASSESSMENT_FACILITY_TYPE", "Facility Type"),
      options: typesOfCategories(masters?.types ?? [], filters.category).map((type) => ({
        code: type.code,
        label: type.name ?? type.code,
      })),
    },
    {
      key: "district",
      label: translateOr(t, "CS_DISTRICT", "District"),
      options: planDistricts.map((district) => ({ code: district.code, label: boundaryLabel(district.code) })),
    },
    {
      key: "block",
      label: translateOr(t, "CS_BLOCK", "Block"),
      options: blocksOfDistricts(planBlocks, filters.district).map((block) => ({
        code: block.code,
        label: boundaryLabel(block.code),
      })),
      emptyHint: filters.district.length
        ? undefined
        : translateOr(t, "QC_FILTER_SELECT_DISTRICT_FIRST", "Select a district first"),
    },
    {
      key: "remoteStatus",
      label: translateOr(t, "PM_ASSESSMENT_REMOTE_STATUS", "Remote Status"),
      options: statusOptions(REMOTE_STATUS_CODES),
    },
    {
      key: "onSiteStatus",
      label: translateOr(t, "PM_ASSESSMENT_ONSITE_STATUS", "On-site Status"),
      options: statusOptions(ONSITE_STATUS_CODES),
    },
    {
      key: "result",
      label: translateOr(t, "PM_ASSESSMENT_RESULT", "Result"),
      options: statusOptions(RESULT_CODES),
    },
  ];

  const updateSearch = (patch: Partial<AssessmentPlanDetailsRouteSearch>) => {
    void navigateSearch({ search: (prev) => ({ ...prev, ...patch }), replace: true });
  };

  // A changed filter starts again from the first page; dropping a category or a district drops the
  // types or blocks that belonged to it.
  const changeFilter = (key: AssessmentFilterKey, codes: string[]) => {
    const next: AssessmentFilters = { ...filters, [key]: codes };
    if (key === "category") {
      next.facilityType = pruneFacilityTypes(filters.facilityType, masters?.types ?? [], codes);
    }
    if (key === "district") {
      next.block = pruneBlocks(filters.block, planBlocks, codes);
    }
    const patch: Partial<AssessmentPlanDetailsRouteSearch> = { pageOffset: 0 };
    for (const filterKey of Object.keys(next) as AssessmentFilterKey[]) {
      patch[filterKey] = next[filterKey].length ? next[filterKey] : undefined;
    }
    updateSearch(patch);
  };

  const clearFilters = () =>
    updateSearch({
      category: undefined,
      facilityType: undefined,
      district: undefined,
      block: undefined,
      remoteStatus: undefined,
      onSiteStatus: undefined,
      result: undefined,
      pageOffset: 0,
    });

  const openMarkResult = (target: AssessmentResult) => {
    const scenario = evaluateMarkResultScenario(selected, target);
    if (scenario === "BLOCK_REMOTE_PENDING" || scenario === "BULK_NOT_SUPPORTED") {
      setPending({ kind: scenario });
      return;
    }
    setPending({ kind: scenario, target, ids: selectedIds });
  };

  const runDecision = (reason?: string) => {
    if (!plan || !pending || !("ids" in pending)) return;
    const action = pending.kind === "ASSIGN_ONSITE" ? "ASSIGN_ONSITE" : pending.target;
    decide.mutate(
      { planId: plan.id, decisions: buildFacilityDecisions(pending.ids, action, reason) },
      {
        onSuccess: (result) => {
          setPending(null);
          setSelection({ scope, ids: [] });
          if (result.failedCount === 0) {
            toast.success(translateOr(t, "PM_ASSESSMENT_ACTION_SUCCESS", "Facilities updated"));
          } else if (result.updatedCount > 0) {
            // Some changed and some didn't, so neither success nor failure.
            toast.warning(
              `${translateOr(t, "ES_PM_ASSESSMENT_ACTION_PARTIAL", "Some facilities could not be updated")} (${result.failedCount} ${translateOr(t, "QC_BULK_APPROVE_FAILED_COUNT", "failed")})`,
            );
          } else {
            toast.error(translateOr(t, "PM_ASSESSMENT_ACTION_ERROR", "Unable to update the facilities"));
          }
        },
        onError: (error) => {
          setPending(null);
          toast.error(translateOr(t, "PM_ASSESSMENT_ACTION_ERROR", "Unable to update the facilities"), {
            description: extractApiErrorMessage(error) ?? somethingWrong,
          });
        },
      },
    );
  };

  const runComplete = () => {
    if (!plan) return;
    completePlan.mutate(plan, {
      onSuccess: () => {
        setCompleteOpen(false);
        toast.success(translateOr(t, "PM_ASSESSMENT_COMPLETE_PLAN_SUCCESS", "Assessment plan completed"));
      },
      onError: (error) => {
        setCompleteOpen(false);
        toast.error(translateOr(t, "PM_ASSESSMENT_COMPLETE_PLAN_ERROR", "Unable to complete the assessment plan"), {
          description: extractApiErrorMessage(error) ?? somethingWrong,
        });
      },
    });
  };

  const runDownload = () => {
    if (!plan) return;
    exportFacilities.mutate(
      { planId: plan.id, filters: filterQuery },
      {
        onError: (error) => {
          // A failed download's body is a Blob too, so its message has to be read first.
          void blobErrorMessage(error).then((message) =>
            toast.error(
              translateOr(t, "PM_ASSESSMENT_FACILITY_DATA_DOWNLOAD_ERROR", "Unable to download the facility data"),
              message ? { description: message } : undefined,
            ),
          );
        },
      },
    );
  };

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
    list = emptyMessage(translateOr(t, "ES_PM_ASSESSMENT_PLAN_NOT_FOUND", "Assessment plan not found"));
  } else if (loading) {
    list = (
      <div className="rounded-xl bg-neutral-25 px-4 py-6 shadow-default">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  } else if (facilities.length === 0) {
    list = emptyMessage(translateOr(t, "PM_ASSESSMENT_NO_FACILITIES_FOUND", "No facilities found"));
  } else {
    const pageIds = facilities.map((facility) => facility.id);
    // A closed plan can't be decided on: no ticks and no actions.
    const listSelection: AssessmentFacilitySelection | undefined = closed
      ? undefined
      : {
          selectedIds,
          onToggleAll: (checked) => setSelection({ scope, ids: checked ? pageIds : [] }),
          onToggleOne: (id, checked) =>
            setSelection({
              scope,
              ids: checked ? [...selectedIds.filter((value) => value !== id), id] : selectedIds.filter((value) => value !== id),
            }),
        };
    const listProps = {
      // The type's MDMS name where it's known.
      facilities: facilities.map((facility) => ({ ...facility, facilityType: typeName(facility.facilityType) })),
      rowPath: (facility: { id: string }) => pmAssessmentFacilityPath(projectId, assessmentId, facility.id),
      selection: listSelection,
    };
    // Phones get one card per facility instead of the wide table; both share one selection. The
    // actions sit under the list on the right, as the installation worklist's approve button.
    list = (
      <div className="flex flex-col gap-[9px] md:rounded-xl md:bg-neutral-25 md:px-4 md:py-6 md:shadow-default">
        <div className="hidden w-full md:block">
          <AssessmentFacilityTable {...listProps} />
        </div>
        <div className="w-full md:hidden">
          <AssessmentFacilityCardList {...listProps} />
        </div>
        {closed ? null : (
          <div className="flex flex-wrap items-center justify-end gap-3">
            {selected.length ? (
              <span className="mr-auto text-body-12 text-neutral-700 tabular-nums">
                {selected.length} {translateOr(t, "PM_ASSESSMENT_FACILITIES_SELECTED", "facilities selected")}
              </span>
            ) : null}
            <Button
              type="button"
              size="sm"
              disabled={!canBulkAssignOnSite(selected)}
              onClick={() => setPending({ kind: "ASSIGN_ONSITE", ids: selectedIds })}
            >
              {translateOr(t, "PM_ASSESSMENT_ACTION_ASSIGN_ONSITE", "Assign for On-site Assessment")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canBulkMarkResult(selected, "ELIGIBLE")}
              onClick={() => openMarkResult("ELIGIBLE")}
            >
              {translateOr(t, "PM_ASSESSMENT_ACTION_MARK_ELIGIBLE", "Mark Eligible")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={!canBulkMarkResult(selected, "NOT_ELIGIBLE")}
              onClick={() => openMarkResult("NOT_ELIGIBLE")}
            >
              {translateOr(t, "PM_ASSESSMENT_ACTION_MARK_NOT_ELIGIBLE", "Mark Not Eligible")}
            </Button>
          </div>
        )}
      </div>
    );
  }

  const goToOffset = (nextOffset: number) => updateSearch({ pageOffset: Math.max(0, nextOffset) });
  const project = projectQuery.data;

  return (
    <div className="space-y-6">
      <TopBar
        title={plan?.name ?? (planQuery.isLoading ? "" : "-")}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: translateOr(t, "PM_LABEL_MY_PROJECTS", "My Projects"), to: pmProjectsPath() },
          { label: project?.name ?? projectId, to: pmProjectFieldPlansPath(projectId) },
          { label: plan?.name ?? assessmentId },
        ]}
      />

      <AssessmentSummaryCard
        summary={plan ? toAssessmentSummary(plan) : undefined}
        action={
          // As the project details card's Edit: Secondary Small button with a pencil.
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!plan || closed}
            onClick={() => {
              void navigate({
                to: pmCreateAssessmentPlanPath(projectId),
                search: { assessmentId, step: 1 },
              });
            }}
          >
            <Pencil aria-hidden="true" />
            {translateOr(t, "ES_PM_EDIT", "Edit")}
          </Button>
        }
      />

      <FacilityToolbar
        filters={<AssessmentFilterPopover categories={filterCategories} filters={filters} onChange={changeFilter} />}
        search={searchText}
        onSearchChange={(value) => updateSearch({ search: value || undefined, pageOffset: 0 })}
        canClear={hasAssessmentFilters(filters)}
        onClearAll={clearFilters}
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

      {/* Download and Proceed sit under the list; Edit sits on the plan's details card. */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!plan || exportFacilities.isPending}
          aria-busy={exportFacilities.isPending}
          onClick={runDownload}
        >
          <Download aria-hidden="true" />
          {translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
        </Button>
        <Button type="button" size="sm" disabled={!canCompleteAssessmentPlan(plan)} onClick={() => setCompleteOpen(true)}>
          {translateOr(t, "PM_ACTION_PROCEED_TO_FIELD_PLAN_CREATION", "Proceed to field plan creation")}
        </Button>
      </div>

      <AssessmentActionDialog
        action={pending}
        isSubmitting={decide.isPending}
        onCancel={() => setPending(null)}
        onConfirm={() => runDecision()}
      />
      {pending?.kind === "REASON_REQUIRED" ? (
        <ReasonRequiredDialog
          target={pending.target}
          isSubmitting={decide.isPending}
          onCancel={() => setPending(null)}
          onConfirm={(reason) => runDecision(reason)}
        />
      ) : null}
      <CompleteAssessmentPlanDialog
        open={completeOpen}
        isSubmitting={completePlan.isPending}
        onCancel={() => setCompleteOpen(false)}
        onConfirm={runComplete}
      />
    </div>
  );
}
