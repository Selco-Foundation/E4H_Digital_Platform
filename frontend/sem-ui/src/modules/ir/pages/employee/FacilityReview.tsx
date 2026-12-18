import { employeeHomePath, extractApiErrorMessage, translateOr, useAuthStore, useTranslate } from "@/shared";
import { Skeleton, TopBar, toast } from "@/ui";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ConfirmReviewDialog } from "../../components/review/ConfirmReviewDialog";
import { FacilityAuditTrail, FacilityReviewInfoCard } from "../../components/review/FacilityReviewHeader";
import { FacilityReviewSections, reviewSectionTitle } from "../../components/review/FacilityReviewSections";
import type { RejectionReasonDraft } from "../../components/review/RejectionReasonDialog";
import { ReviewActionBar } from "../../components/review/ReviewActionBar";
import { useDownloadReviewReport } from "../../hooks/use-download-review-report";
import { useFacilityAssets } from "../../hooks/use-facility-assets";
import { useFacilityReview } from "../../hooks/use-facility-review";
import { useInstallationPlans } from "../../hooks/use-installation-plans";
import { useInstallationImageCriteria, useRejectionReasonOptions } from "../../hooks/use-review-masters";
import { useSectionDocuments } from "../../hooks/use-section-documents";
import { useSubmitReview, type ReviewDecision } from "../../hooks/use-submit-review";
import type { ReviewFile, SectionRejectionReasons } from "../../types/facility-review";
import { hasIrAccess } from "../../utils/access";
import { installationReportFilename } from "../../utils/installation-report-zip";
import { hasAnyRejectionReason } from "../../utils/rejection-reasons";
import { buildReviewSections } from "../../utils/review-sections";
import { irActivitiesPath, irInstallationPlansPath } from "../../utils/paths";

/** Only a report the field supervisor submitted, and assigned to this reviewer, can be decided. */
const STATUS_AWAITING_REVIEW = "SUBMITTED_BY_SUPERVISOR";

/** One installation's report: its facts and history, each part to check, and the decision. */
export function FacilityReview() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed params; read them loosely instead.
  const { planId = "", activityId = "" } = useParams({ strict: false }) as { planId?: string; activityId?: string };

  const planQuery = useInstallationPlans({ ids: planId ? [planId] : undefined });
  const plan = planQuery.data?.plans.find((item) => item.id === planId);
  const reviewQuery = useFacilityReview(activityId);
  const detail = reviewQuery.data;
  const assetsQuery = useFacilityAssets(activityId);
  const criteriaQuery = useInstallationImageCriteria(detail?.facility.systemType);
  const reasonOptionsQuery = useRejectionReasonOptions();

  const [expanded, setExpanded] = useState<string[]>([]);
  // Sections stay loaded once opened, so closing and reopening one doesn't fetch it again.
  const [opened, setOpened] = useState<string[]>([]);
  const documents = useSectionDocuments(detail, opened);
  const [reasons, setReasons] = useState<SectionRejectionReasons>({});
  const [decision, setDecision] = useState<ReviewDecision | null>(null);
  const submitReview = useSubmitReview();
  const downloadReport = useDownloadReviewReport();

  const sections = useMemo(
    () => buildReviewSections(assetsQuery.data ?? [], detail?.workflowDocuments ?? [], criteriaQuery.data ?? []),
    [assetsQuery.data, detail?.workflowDocuments, criteriaQuery.data],
  );

  if (!hasIrAccess(user?.roles)) {
    return null;
  }

  const facility = detail?.facility;
  const facilityName = facility?.facilityName ?? "";
  const canDecide = facility?.status.toUpperCase() === STATUS_AWAITING_REVIEW && facility.canAct;
  const hasAnyReason = hasAnyRejectionReason(reasons);
  const reportName = installationReportFilename(facilityName, facility?.projectName ?? "");

  const changeExpanded = (key: string, open: boolean) => {
    setExpanded((prev) => (open ? [...prev.filter((item) => item !== key), key] : prev.filter((item) => item !== key)));
    if (open) {
      setOpened((prev) => (prev.includes(key) ? prev : [...prev, key]));
    }
  };

  const addReason = (section: string, draft: RejectionReasonDraft) =>
    setReasons((prev) => ({
      ...prev,
      [section]: [...(prev[section] ?? []), { id: crypto.randomUUID(), ...draft }],
    }));

  const editReason = (section: string, reasonId: string, draft: RejectionReasonDraft) =>
    setReasons((prev) => ({
      ...prev,
      [section]: (prev[section] ?? []).map((reason) => (reason.id === reasonId ? { ...reason, ...draft } : reason)),
    }));

  const removeReason = (section: string, reasonId: string) =>
    setReasons((prev) => ({ ...prev, [section]: (prev[section] ?? []).filter((reason) => reason.id !== reasonId) }));

  const runDownload = (report: ReviewFile) => {
    downloadReport.mutate(
      { url: report.url, filename: reportName },
      {
        onError: () =>
          toast.error(
            translateOr(
              t,
              "COMMON_INSTALLATION_REPORT_DOWNLOAD_FAILED",
              "Unable to download installation reports. Please try again.",
            ),
          ),
      },
    );
  };

  const submit = () => {
    if (!decision || !detail) return;
    const approve = decision === "approve";
    const sectionLabels = Object.fromEntries(sections.map((section) => [section.key, reviewSectionTitle(section, t)]));

    submitReview.mutate(
      {
        activityFacilityId: detail.facility.id,
        decision,
        documents: detail.workflowDocuments,
        reasons: approve ? undefined : reasons,
        sectionLabels,
      },
      {
        onSuccess: () => {
          setDecision(null);
          setReasons({});
          toast.success(
            approve
              ? translateOr(t, "QC_FACILITY_APPROVE_SUCCESS", "Installation report approved")
              : translateOr(t, "QC_FACILITY_REJECT_SUCCESS", "Installation report rejected"),
          );
          void navigate({ to: irActivitiesPath(planId) });
        },
        onError: (error) => {
          setDecision(null);
          toast.error(
            approve
              ? translateOr(t, "QC_FACILITY_APPROVE_FAILURE", "Failed to approve the installation report")
              : translateOr(t, "QC_FACILITY_REJECT_FAILURE", "Failed to reject the installation report"),
            {
              description:
                extractApiErrorMessage(error) ??
                translateOr(t, "ES_SOMETHING_WRONG", "Something went wrong. Please try again."),
            },
          );
        },
      },
    );
  };

  const message = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let content;
  if (reviewQuery.isError) {
    content = message(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (reviewQuery.isPending) {
    content = (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  } else if (!detail) {
    content = message(translateOr(t, "CS_NO_FACILITIES_FOUND", "No facilities found"));
  } else {
    const sectionsLoading = assetsQuery.isPending || criteriaQuery.isPending;
    content = (
      <>
        <FacilityReviewInfoCard facility={detail.facility} />
        <FacilityAuditTrail auditTrail={detail.auditTrail} />
        {assetsQuery.isError
          ? message(translateOr(t, "QC_ASSETS_LOAD_FAILED", "Unable to load the installation's assets."))
          : null}
        <FacilityReviewSections
          t={t}
          sections={sections}
          expanded={expanded}
          onExpandedChange={changeExpanded}
          documents={documents}
          reasons={reasons}
          reasonOptions={reasonOptionsQuery.data ?? []}
          canEditReasons={Boolean(canDecide)}
          onAddReason={addReason}
          onEditReason={editReason}
          onRemoveReason={removeReason}
          reportName={reportName}
          onDownloadReport={runDownload}
          downloadingReport={downloadReport.isPending}
        />
        {sectionsLoading ? <Skeleton className="h-16 w-full rounded-xl" /> : null}
      </>
    );
  }

  return (
    // A flex column filling SidebarInset: the content scrolls in its own region and the decision bar
    // stays below it, always on screen and inside SidebarInset's padded, rounded box.
    <div className="flex h-full min-h-0 flex-col">
      <div data-inner-scroll className="min-h-0 flex-1 space-y-6 overflow-y-auto">
        <TopBar
          title={facilityName || (reviewQuery.isPending ? "" : "-")}
          breadcrumbs={[
            { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
            { label: translateOr(t, "QC_INSTALLATION_PLANS", "Installation Plans"), to: irInstallationPlansPath() },
            { label: plan?.name ?? planId, to: irActivitiesPath(planId) },
            { label: facilityName || activityId },
          ]}
        />
        {content}
      </div>

      {detail && canDecide ? (
        <div className="shrink-0 pt-4">
          <ReviewActionBar
            hasAnyReason={hasAnyReason}
            isSubmitting={submitReview.isPending}
            onApprove={() => setDecision("approve")}
            onReject={() => setDecision("reject")}
          />
        </div>
      ) : null}

      <ConfirmReviewDialog
        decision={decision}
        facilityName={facilityName}
        isSubmitting={submitReview.isPending}
        onCancel={() => setDecision(null)}
        onConfirm={submit}
      />
    </div>
  );
}
