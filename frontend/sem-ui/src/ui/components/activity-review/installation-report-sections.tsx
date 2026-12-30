import { translateOr, useTranslate, type ReviewFile, type ReviewSection, type SectionDocumentsState } from "@/shared";
import type { ReactNode } from "react";
import { AssetSectionBody } from "./asset-section-body";
import { InstallationImageSectionBody, ReportSectionBody, WarrantyCardSectionBody } from "./document-section-bodies";
import { ReviewSectionCard } from "./review-section-card";

type Translate = (key: string) => string;

/** A section's title, which is also saved with its rejection reasons for the audit trail. */
export function reviewSectionTitle(section: ReviewSection, t: Translate): string {
  switch (section.kind) {
    case "asset":
      return translateOr(t, `QC_${section.key}_SUMMARY`, section.key);
    case "report":
      return translateOr(t, "QC_INSTALLATION_COMPLETION_REPORT_SUMMARY", "Installation Completion Report");
    case "warranty":
      return translateOr(t, "QC_WARRANTY_CARD", "Warranty Card");
    case "image":
      // MDMS free text: shown as it is.
      return section.criterion.shortTitle;
  }
}

interface InstallationReportSectionsProps {
  sections: ReviewSection[];
  expanded: string[];
  onExpandedChange: (key: string, expanded: boolean) => void;
  documents: Record<string, SectionDocumentsState>;
  reportName: string;
  onDownloadReport: (report: ReviewFile) => void;
  downloadingReport: boolean;
  /** Beside a section's title, e.g. a reviewer's "Add rejection reason". */
  headerAction?: (section: ReviewSection) => ReactNode;
  /** Under a section's title, e.g. the reasons given for it. */
  chips?: (section: ReviewSection) => ReactNode;
}

/** Every part of an installation's submitted report as a card that opens on demand. */
export function InstallationReportSections({
  sections,
  expanded,
  onExpandedChange,
  documents,
  reportName,
  onDownloadReport,
  downloadingReport,
  headerAction,
  chips,
}: InstallationReportSectionsProps) {
  const { t } = useTranslate();

  const body = (section: ReviewSection) => {
    const loaded = documents[section.key]?.data;
    switch (section.kind) {
      case "asset":
        return <AssetSectionBody asset={section.asset} documents={loaded} />;
      case "report":
        return (
          <ReportSectionBody
            documents={loaded}
            reportName={reportName}
            onDownloadReport={onDownloadReport}
            downloading={downloadingReport}
          />
        );
      case "warranty":
        return <WarrantyCardSectionBody documents={loaded} />;
      case "image":
        return <InstallationImageSectionBody criterion={section.criterion} documents={loaded} />;
    }
  };

  return (
    <>
      {sections.map((section) => {
        const state = documents[section.key];
        return (
          <ReviewSectionCard
            key={section.key}
            id={section.key}
            title={reviewSectionTitle(section, t)}
            expanded={expanded.includes(section.key)}
            onExpandedChange={(open) => onExpandedChange(section.key, open)}
            isLoading={state?.isLoading}
            error={
              state?.isError
                ? {
                    message: translateOr(t, "QC_SECTION_DOCUMENTS_LOAD_FAILED", "Unable to load the documents."),
                    retryLabel: translateOr(t, "CORE_COMMON_RETRY", "Retry"),
                    onRetry: state.refetch,
                  }
                : undefined
            }
            headerAction={headerAction?.(section) ?? null}
            chips={chips?.(section) ?? null}
          >
            {body(section)}
          </ReviewSectionCard>
        );
      })}
    </>
  );
}
