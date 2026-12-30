import {
  employeeHomePath,
  extractApiErrorMessage,
  translateOr,
  useAuthStore,
  useDownloadInstallationReport,
  useTranslate,
  type ReviewFile,
} from "@/shared";
import { ReviewSectionCard, Skeleton, TopBar, toast } from "@/ui";
import { useParams } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  AmcVisitAuditTrail,
  AmcVisitInfoCard,
  AmcVisitReportBody,
  AmcVisitReportFileBody,
} from "../../components/amc-visit-details/AmcVisitSections";
import { useAmcConfigurationItem } from "../../hooks/use-amc-configurations";
import {
  useAmcFormConfig,
  useAmcVisitImages,
  useAmcVisitReportFile,
  useAmcVisitView,
} from "../../hooks/use-amc-visit-details";
import { hasPmAccess } from "../../utils/access";
import { buildAmcVisitReportSections } from "../../utils/amc-visit-details";
import { pmAmcConfigurationsPath, pmAmcVisitsPath } from "../../utils/paths";

const REPORT_SECTION = "visit-report";
const REPORT_FILE_SECTION = "installation-report";

/**
 * One AMC visit, read only: its facts, workflow history, the report filled in at the visit with its
 * photos, and the installation form submitted with it, as installation-ui shows them.
 */
export function AmcVisitDetailsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);
  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed params; read them loosely instead.
  const { configurationId = "", visitId = "" } = useParams({ strict: false }) as {
    configurationId?: string;
    visitId?: string;
  };

  const configurationQuery = useAmcConfigurationItem(configurationId || undefined);
  const visitQuery = useAmcVisitView(visitId || undefined);
  const view = visitQuery.data;

  const [expanded, setExpanded] = useState<string[]>([]);
  // Sections stay loaded once opened, so closing and reopening one doesn't fetch it again.
  const [opened, setOpened] = useState<string[]>([]);
  const formQuery = useAmcFormConfig(Boolean(view?.responses));
  const imagesQuery = useAmcVisitImages(view?.imageFileStoreIds ?? [], opened.includes(REPORT_SECTION));
  const reportFileQuery = useAmcVisitReportFile(view?.reportFileStoreId, opened.includes(REPORT_FILE_SECTION));
  const downloadReport = useDownloadInstallationReport();

  const reportSections = useMemo(
    () => (view?.responses ? buildAmcVisitReportSections(view.responses, formQuery.data ?? undefined) : []),
    [view?.responses, formQuery.data],
  );

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  const facilityName = view?.detail.facilityName ?? "";
  const configurationName = configurationQuery.data?.facilityName;

  const changeExpanded = (key: string, open: boolean) => {
    setExpanded((prev) => (open ? [...prev.filter((item) => item !== key), key] : prev.filter((item) => item !== key)));
    if (open) {
      setOpened((prev) => (prev.includes(key) ? prev : [...prev, key]));
    }
  };

  const runDownload = (file: ReviewFile) => {
    downloadReport.mutate(
      { url: file.url, filename: `${facilityName}.pdf` },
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

  let body;
  if (visitQuery.isError) {
    body = message(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (visitQuery.isLoading) {
    body = (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full rounded-xl" />
        <Skeleton className="h-48 w-full rounded-xl" />
      </div>
    );
  } else if (!view) {
    body = message(translateOr(t, "CS_NO_VISITS_FOUND", "No visits found"));
  } else {
    const retryLabel = translateOr(t, "CORE_COMMON_RETRY", "Retry");
    const loadError = translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results");
    body = (
      <div className="space-y-4">
        <AmcVisitInfoCard detail={view.detail} />
        <AmcVisitAuditTrail auditTrail={view.auditTrail} />
        {/* As installation-ui, the visit report shows only once one was submitted. */}
        {view.responses ? (
          <ReviewSectionCard
            id={REPORT_SECTION}
            title={translateOr(t, "AMC_INSTALLATION_FORM", "Visit Report")}
            expanded={expanded.includes(REPORT_SECTION)}
            onExpandedChange={(open) => changeExpanded(REPORT_SECTION, open)}
            isLoading={formQuery.isLoading || imagesQuery.isLoading}
            error={
              formQuery.isError || imagesQuery.isError
                ? {
                    message: loadError,
                    retryLabel,
                    onRetry: () => {
                      void formQuery.refetch();
                      void imagesQuery.refetch();
                    },
                  }
                : undefined
            }
          >
            <AmcVisitReportBody sections={reportSections} images={imagesQuery.data ?? []} />
          </ReviewSectionCard>
        ) : null}
        <ReviewSectionCard
          id={REPORT_FILE_SECTION}
          title={translateOr(t, "AMC_INSTALLATION_REPORT", "Installation Report")}
          expanded={expanded.includes(REPORT_FILE_SECTION)}
          onExpandedChange={(open) => changeExpanded(REPORT_FILE_SECTION, open)}
          isLoading={reportFileQuery.isLoading}
          error={
            reportFileQuery.isError
              ? { message: loadError, retryLabel, onRetry: () => void reportFileQuery.refetch() }
              : undefined
          }
        >
          <AmcVisitReportFileBody
            file={reportFileQuery.data}
            name={`${facilityName}.pdf`}
            onDownload={runDownload}
            downloading={downloadReport.isPending}
          />
        </ReviewSectionCard>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={facilityName || (visitQuery.isLoading ? "" : "-")}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: translateOr(t, "PM_LABEL_AMCS", "AMCs"), to: pmAmcConfigurationsPath() },
          { label: configurationName ?? configurationId, to: pmAmcVisitsPath(configurationId) },
          { label: facilityName || visitId },
        ]}
      />
      {body}
    </div>
  );
}
