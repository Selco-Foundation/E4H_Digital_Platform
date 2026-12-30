import { employeeHomePath, extractApiErrorMessage, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Skeleton, TopBar, toast } from "@/ui";
import { useParams } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  AssessmentActionDialog,
  ReasonRequiredDialog,
  type PendingAssessmentAction,
} from "../../components/assessment-details/AssessmentActionDialogs";
import { AssessmentFacilityActionBar } from "../../components/assessment-facility-details/AssessmentFacilityActionBar";
import { AssessmentFacilityInfoCard } from "../../components/assessment-facility-details/AssessmentFacilityInfoCard";
import { AssessmentResponseSection } from "../../components/assessment-facility-details/AssessmentResponseSection";
import {
  useAssessmentFacilityDetail,
  useAssessmentFormSchemas,
  useAssessmentPlanDetail,
  useFacilityDecision,
  useFacilityMasters,
} from "../../hooks/use-assessment-details";
import { useProject } from "../../hooks/use-project";
import type { AssessmentResult } from "../../types/assessment-details";
import { hasPmAccess } from "../../utils/access";
import {
  buildFacilityDecisions,
  canAssignForOnSite,
  evaluateMarkResultScenario,
  isAssessmentPlanClosed,
} from "../../utils/assessment-details";
import { buildAssessmentResponseSections } from "../../utils/assessment-facility-details";
import { pmAssessmentPlanPath, pmProjectFieldPlansPath, pmProjectsPath } from "../../utils/paths";

const REMOTE_SECTION = "remote";
const SITE_SECTION = "site";

/**
 * One facility of an assessment plan, as installation-ui's: its assessments and result, then the
 * answers of its newest remote and on-site forms. While the plan is open it can be sent for an
 * on-site assessment or given a result, with the same checks as the plan's list.
 */
export function AssessmentFacilityDetailsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed params; read them loosely instead.
  const {
    projectId = "",
    assessmentId = "",
    planFacilityId = "",
  } = useParams({ strict: false }) as { projectId?: string; assessmentId?: string; planFacilityId?: string };

  const allowed = hasPmAccess(user?.roles);
  const projectQuery = useProject(projectId || undefined);
  const planQuery = useAssessmentPlanDetail(assessmentId || undefined);
  const detailQuery = useAssessmentFacilityDetail(planFacilityId || undefined);
  const schemasQuery = useAssessmentFormSchemas();
  const mastersQuery = useFacilityMasters();
  const decide = useFacilityDecision();

  const [pending, setPending] = useState<PendingAssessmentAction | null>(null);
  // Both answer cards start open.
  const [collapsed, setCollapsed] = useState<string[]>([]);

  const detail = detailQuery.data;
  const { remoteSections, siteSections } = useMemo(
    () => buildAssessmentResponseSections(detail?.submissions ?? [], schemasQuery.data ?? []),
    [detail?.submissions, schemasQuery.data],
  );

  if (!allowed) {
    return null;
  }

  const plan = planQuery.data;
  // A closed plan can't be decided on; nor can one still loading.
  const canDecide = Boolean(plan) && !isAssessmentPlanClosed(plan);
  const typeName = (code: string) => mastersQuery.data?.types.find((type) => type.code === code)?.name ?? code;
  const facility = detail ? { ...detail.facility, facilityType: typeName(detail.facility.facilityType) } : undefined;
  const facilityName = facility?.name ?? "";
  const somethingWrong = translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again.");

  const openMarkResult = (target: AssessmentResult) => {
    if (!facility) return;
    // One facility is never a mixed selection, so the bulk refusal can't come up here.
    const scenario = evaluateMarkResultScenario([facility], target);
    if (scenario === "BLOCK_REMOTE_PENDING" || scenario === "BULK_NOT_SUPPORTED") {
      setPending({ kind: scenario });
      return;
    }
    setPending({ kind: scenario, target, ids: [facility.id] });
  };

  const runDecision = (reason?: string) => {
    if (!facility || !pending || !("ids" in pending)) return;
    const action = pending.kind === "ASSIGN_ONSITE" ? "ASSIGN_ONSITE" : pending.target;
    const [decision] = buildFacilityDecisions([facility.id], action, reason);
    decide.mutate(decision, {
      onSuccess: () => {
        setPending(null);
        toast.success(translateOr(t, "PM_ASSESSMENT_ACTION_SUCCESS", "Facilities updated"));
      },
      onError: (error) => {
        setPending(null);
        toast.error(translateOr(t, "PM_ASSESSMENT_ACTION_ERROR", "Unable to update the facilities"), {
          description: extractApiErrorMessage(error) ?? somethingWrong,
        });
      },
    });
  };

  const changeExpanded = (key: string, open: boolean) =>
    setCollapsed((prev) => (open ? prev.filter((item) => item !== key) : [...prev.filter((item) => item !== key), key]));

  const message = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let content;
  if (detailQuery.isError) {
    content = message(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (detailQuery.isPending) {
    content = (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  } else if (!facility) {
    content = message(translateOr(t, "CS_NO_FACILITIES_FOUND", "No facilities found"));
  } else {
    content = (
      <>
        <AssessmentFacilityInfoCard facility={facility} />
        {schemasQuery.isPending && detail?.submissions.length ? <Skeleton className="h-16 w-full rounded-xl" /> : null}
        {remoteSections.length ? (
          <AssessmentResponseSection
            id={REMOTE_SECTION}
            title={translateOr(t, "PM_ASSESSMENT_RESPONSES", "Remote Assessment Responses")}
            sections={remoteSections}
            expanded={!collapsed.includes(REMOTE_SECTION)}
            onExpandedChange={(open) => changeExpanded(REMOTE_SECTION, open)}
          />
        ) : null}
        {siteSections.length ? (
          <AssessmentResponseSection
            id={SITE_SECTION}
            title={translateOr(t, "PM_ASSESSMENT_SITE_RESPONSES", "On-site Assessment Responses")}
            sections={siteSections}
            expanded={!collapsed.includes(SITE_SECTION)}
            onExpandedChange={(open) => changeExpanded(SITE_SECTION, open)}
          />
        ) : null}
      </>
    );
  }

  return (
    // A flex column filling SidebarInset: the content scrolls in its own region and the decisions
    // stay below it, always on screen and inside SidebarInset's padded, rounded box.
    <div className="flex h-full min-h-0 flex-col">
      <div data-inner-scroll className="min-h-0 flex-1 space-y-6 overflow-y-auto">
        <TopBar
          title={facilityName || (detailQuery.isPending ? "" : "-")}
          breadcrumbs={[
            { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
            { label: translateOr(t, "PM_LABEL_MY_PROJECTS", "My Projects"), to: pmProjectsPath() },
            { label: projectQuery.data?.name ?? projectId, to: pmProjectFieldPlansPath(projectId) },
            { label: plan?.name ?? assessmentId, to: pmAssessmentPlanPath(projectId, assessmentId) },
            { label: facilityName || planFacilityId },
          ]}
        />
        {content}
      </div>

      {facility && canDecide ? (
        <div className="shrink-0 pt-4">
          <AssessmentFacilityActionBar
            canAssignOnSite={canAssignForOnSite(facility)}
            canMarkEligible={facility.result !== "ELIGIBLE"}
            canMarkNotEligible={facility.result !== "NOT_ELIGIBLE"}
            isSubmitting={decide.isPending}
            onAssignOnSite={() => setPending({ kind: "ASSIGN_ONSITE", ids: [facility.id] })}
            onMarkEligible={() => openMarkResult("ELIGIBLE")}
            onMarkNotEligible={() => openMarkResult("NOT_ELIGIBLE")}
          />
        </div>
      ) : null}

      <AssessmentActionDialog
        action={pending}
        facilityName={facilityName}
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
    </div>
  );
}
