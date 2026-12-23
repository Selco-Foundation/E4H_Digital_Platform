import {
  buildReviewSections,
  employeeHomePath,
  extractApiErrorMessage,
  installationReportFilename,
  translateOr,
  useActivityFacilityDetail,
  useAuthStore,
  useDownloadInstallationReport,
  useFacilityAssets,
  useInstallationImageCriteria,
  useSectionDocuments,
  useTranslate,
  type ReviewFile,
} from "@/shared";
import { FacilityAuditTrail, FacilityReviewInfoCard, InstallationReportSections, Skeleton, TopBar, toast } from "@/ui";
import { useParams } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useFieldPlan } from "../../hooks/use-field-plans";
import { hasPmAccess } from "../../utils/access";
import { pmFieldPlanFacilitiesPath, pmFieldPlansPath } from "../../utils/paths";

/** One installation of a field plan: its facts, history and every part of its submitted report. */
export function FacilityActivityDetailsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed params; read them loosely instead.
  const { fieldPlanId = "", facilityId = "" } = useParams({ strict: false }) as {
    fieldPlanId?: string;
    facilityId?: string;
  };

  const allowed = hasPmAccess(user?.roles);
  const planQuery = useFieldPlan(fieldPlanId || undefined);
  const detailQuery = useActivityFacilityDetail(facilityId || undefined, { enabled: allowed });
  const detail = detailQuery.data;
  const assetsQuery = useFacilityAssets(facilityId || undefined, { enabled: allowed });
  const criteriaQuery = useInstallationImageCriteria(detail?.facility.systemType);

  const [expanded, setExpanded] = useState<string[]>([]);
  // Sections stay loaded once opened, so closing and reopening one doesn't fetch it again.
  const [opened, setOpened] = useState<string[]>([]);
  const documents = useSectionDocuments(detail, opened);
  const downloadReport = useDownloadInstallationReport();

  const sections = useMemo(
    () => buildReviewSections(assetsQuery.data ?? [], detail?.workflowDocuments ?? [], criteriaQuery.data ?? []),
    [assetsQuery.data, detail?.workflowDocuments, criteriaQuery.data],
  );

  if (!allowed) {
    return null;
  }

  const facility = detail?.facility;
  const facilityName = facility?.facilityName ?? "";
  const planName = planQuery.data?.name;
  const reportName = installationReportFilename(facilityName, facility?.projectName ?? "");

  const changeExpanded = (key: string, open: boolean) => {
    setExpanded((prev) => (open ? [...prev.filter((item) => item !== key), key] : prev.filter((item) => item !== key)));
    if (open) {
      setOpened((prev) => (prev.includes(key) ? prev : [...prev, key]));
    }
  };

  const runDownload = (report: ReviewFile) => {
    downloadReport.mutate(
      { url: report.url, filename: reportName },
      {
        onError: (error) => {
          const apiMessage = extractApiErrorMessage(error);
          toast.error(
            translateOr(
              t,
              "COMMON_INSTALLATION_REPORT_DOWNLOAD_FAILED",
              "Unable to download installation reports. Please try again.",
            ),
            apiMessage ? { description: apiMessage } : undefined,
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
  if (detailQuery.isError) {
    content = message(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (detailQuery.isPending) {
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
        <FacilityReviewInfoCard
          facility={detail.facility}
          planNameLabel={translateOr(t, "ES_PM_FIELD_PLAN_NAME", "Field Plan Name")}
        />
        <FacilityAuditTrail auditTrail={detail.auditTrail} />
        {assetsQuery.isError
          ? message(translateOr(t, "QC_ASSETS_LOAD_FAILED", "Unable to load the installation's assets."))
          : null}
        <InstallationReportSections
          sections={sections}
          expanded={expanded}
          onExpandedChange={changeExpanded}
          documents={documents}
          reportName={reportName}
          onDownloadReport={runDownload}
          downloadingReport={downloadReport.isPending}
        />
        {sectionsLoading ? <Skeleton className="h-16 w-full rounded-xl" /> : null}
      </>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={facilityName || (detailQuery.isPending ? "" : "-")}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: translateOr(t, "ES_PM_FIELD_PLANS", "Field Plans"), to: pmFieldPlansPath() },
          { label: planName ?? fieldPlanId, to: pmFieldPlanFacilitiesPath(fieldPlanId) },
          { label: facilityName || facilityId },
        ]}
      />
      {content}
    </div>
  );
}
