import { translateOr, type ReviewFile, type ReviewSection, type SectionDocumentsState } from "@/shared";
import { Button, InstallationReportSections, reviewSectionTitle } from "@/ui";
import { Plus } from "lucide-react";
import { useState } from "react";
import type { RejectionReason, RejectionReasonOption, SectionRejectionReasons } from "../../types/rejection-reason";
import { availableReasonOptions } from "../../utils/rejection-reasons";
import { ReasonChips } from "./ReasonChips";
import { RejectionReasonDialog, type RejectionReasonDraft } from "./RejectionReasonDialog";

type Translate = (key: string) => string;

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

/** Every part of the report, with the reasons this reviewer gives for it while deciding. */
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
  const dialogReasons = dialog ? (reasons[dialog.section.key] ?? []) : [];

  return (
    <>
      <InstallationReportSections
        sections={sections}
        expanded={expanded}
        onExpandedChange={onExpandedChange}
        documents={documents}
        reportName={reportName}
        onDownloadReport={onDownloadReport}
        downloadingReport={downloadingReport}
        headerAction={(section) =>
          canEditReasons ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setDialog({ section })}>
              <Plus aria-hidden="true" />
              {translateOr(t, "CS_ACTION_ADD_REJECTION_REASON", "Add Rejection Reason")}
            </Button>
          ) : null
        }
        chips={(section) => {
          const sectionReasons = reasons[section.key] ?? [];
          return canEditReasons && sectionReasons.length ? (
            <ReasonChips
              reasons={sectionReasons}
              onEdit={(reason) => setDialog({ section, editing: reason })}
              onRemove={(reasonId) => onRemoveReason(section.key, reasonId)}
            />
          ) : null;
        }}
      />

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
