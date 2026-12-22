import { translateOr } from "@/shared";
import { Button, ReviewSectionCard } from "@/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import type { SectionDocumentsState } from "../../hooks/use-section-documents";
import type {
  RejectionReason,
  RejectionReasonOption,
  ReviewFile,
  SectionRejectionReasons,
} from "../../types/facility-review";
import { availableReasonOptions } from "../../utils/rejection-reasons";
import type { ReviewSection } from "../../utils/review-sections";
import { AssetSectionBody } from "./AssetSectionBody";
import { InstallationImageSectionBody, ReportSectionBody, WarrantyCardSectionBody } from "./DocumentSectionBodies";
import { ReasonChips } from "./ReasonChips";
import { RejectionReasonDialog, type RejectionReasonDraft } from "./RejectionReasonDialog";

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

interface FacilityReviewSectionsProps {
  t: Translate;
  sections: ReviewSection[];
  expanded: string[];
  onExpandedChange: (key: string, expanded: boolean) => void;
  documents: Record<string, SectionDocumentsState>;
  reasons: SectionRejectionReasons;
  reasonOptions: RejectionReasonOption[];
  /** Reasons can be given only while the report waits for this reviewer's decision. */
  canEditReasons: boolean;
  onAddReason: (section: string, draft: RejectionReasonDraft) => void;
  onEditReason: (section: string, reasonId: string, draft: RejectionReasonDraft) => void;
  onRemoveReason: (section: string, reasonId: string) => void;
  reportName: string;
  onDownloadReport: (report: ReviewFile) => void;
  downloadingReport: boolean;
}

interface DialogState {
  section: ReviewSection;
  editing?: RejectionReason;
}

/** Every part of the report as a card that opens on demand, with the reasons given for it. */
export function FacilityReviewSections({
  t,
  sections,
  expanded,
  onExpandedChange,
  documents,
  reasons,
  reasonOptions,
  canEditReasons,
  onAddReason,
  onEditReason,
  onRemoveReason,
  reportName,
  onDownloadReport,
  downloadingReport,
}: FacilityReviewSectionsProps) {
  const [dialog, setDialog] = useState<DialogState | null>(null);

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

  const dialogReasons = dialog ? (reasons[dialog.section.key] ?? []) : [];

  return (
    <>
      {sections.map((section) => {
        const title = reviewSectionTitle(section, t);
        const sectionReasons = reasons[section.key] ?? [];
        const state = documents[section.key];
        return (
          <ReviewSectionCard
            key={section.key}
            id={section.key}
            title={title}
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
            headerAction={
              canEditReasons ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setDialog({ section })}>
                  <Plus aria-hidden="true" />
                  {translateOr(t, "CS_ACTION_ADD_REJECTION_REASON", "Add Rejection Reason")}
                </Button>
              ) : null
            }
            chips={
              canEditReasons && sectionReasons.length ? (
                <ReasonChips
                  reasons={sectionReasons}
                  onEdit={(reason) => setDialog({ section, editing: reason })}
                  onRemove={(reasonId) => onRemoveReason(section.key, reasonId)}
                />
              ) : null
            }
          >
            {body(section)}
          </ReviewSectionCard>
        );
      })}

      {dialog ? (
        <RejectionReasonDialog
          sectionTitle={reviewSectionTitle(dialog.section, t)}
          options={availableReasonOptions(
            reasonOptions,
            dialogReasons.map((reason) => reason.reason),
            dialog.editing?.reason,
          )}
          initialValue={dialog.editing ? { reason: dialog.editing.reason, comment: dialog.editing.comment } : undefined}
          onSubmit={(draft) =>
            dialog.editing
              ? onEditReason(dialog.section.key, dialog.editing.id, draft)
              : onAddReason(dialog.section.key, draft)
          }
          onDelete={dialog.editing ? () => onRemoveReason(dialog.section.key, dialog.editing!.id) : undefined}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
