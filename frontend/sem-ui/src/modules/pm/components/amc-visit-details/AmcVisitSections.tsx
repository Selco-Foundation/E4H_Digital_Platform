import { translateOr, useTranslate, type ReviewFile } from "@/shared";
import {
  AuditTrailTimeline,
  DocumentTile,
  ImageThumbnailGrid,
  LabeledValueGroup,
  ReviewInfoCard,
  type AuditTrailCheckpoint,
} from "@/ui";
import type { AmcVisitAuditEntry, AmcVisitDetail, AmcVisitReportSection } from "../../types/amc-visit";
import { boundaryLabel } from "../../utils/project-labels";
import { amcVisitStatusLabel } from "../amc-visits/AmcVisitTable";

/** The visit's facts, as installation-ui's info card: places, facility type, status and AMC numbers. */
export function AmcVisitInfoCard({ detail }: Readonly<{ detail: AmcVisitDetail }>) {
  const { t } = useTranslate();
  const place = (code: string) => (code ? boundaryLabel(t, code) : "-");

  return (
    <ReviewInfoCard
      items={[
        { label: translateOr(t, "PM_PROJECT_INFO_STATE", "State"), value: place(detail.state) },
        { label: translateOr(t, "CS_DISTRICT", "District"), value: place(detail.district) },
        { label: translateOr(t, "CS_BLOCK", "Block"), value: place(detail.block) },
        { label: translateOr(t, "CS_HEALTH_FACILITY_TYPE", "Health Facility Type"), value: detail.facilityType },
        { label: translateOr(t, "CS_STATUS", "Status"), value: amcVisitStatusLabel(t, detail.status) },
        { label: translateOr(t, "AMC_NUMBER", "AMC Number"), value: detail.amcNumber },
        { label: translateOr(t, "AMC_COMPLETED_NUMBERS", "Completed AMC Numbers"), value: detail.completedAmcNumbers },
        { label: translateOr(t, "AMC_LAPSED_NUMBERS", "Lapsed AMC Numbers"), value: detail.lapsedAmcNumbers },
      ]}
    />
  );
}

/** The visit's workflow steps, newest first, with the reasons given at each; nothing when it has none. */
export function AmcVisitAuditTrail({ auditTrail }: Readonly<{ auditTrail: AmcVisitAuditEntry[] }>) {
  const { t } = useTranslate();
  const reasonsLabel = translateOr(t, "ES_PM_AMC_VISIT_REASONS", "Reasons");
  const checkpoints: AuditTrailCheckpoint[] = auditTrail.map((entry) => ({
    id: entry.id,
    label: amcVisitStatusLabel(t, entry.status.toUpperCase()),
    date: entry.date,
    rejected: entry.status.toUpperCase().includes("REJECT"),
    sections: entry.reasons.length ? [{ id: "reasons", label: reasonsLabel, reasons: entry.reasons }] : [],
  }));

  return <AuditTrailTimeline title={translateOr(t, "AUDIT_TRAIL", "Audit Trail")} checkpoints={checkpoints} />;
}

function NotApplicable() {
  const { t } = useTranslate();
  return <p className="text-body-9 text-neutral-500">{translateOr(t, "CORE_COMMON_NOT_APPLICABLE", "NA")}</p>;
}

interface AmcVisitReportBodyProps {
  sections: AmcVisitReportSection[];
  images: string[];
}

/**
 * The visit report's answers, a box per form section, then its photos. An unanswered field shows as
 * "NA", as installation-ui lists every field of the form.
 */
export function AmcVisitReportBody({ sections, images }: Readonly<AmcVisitReportBodyProps>) {
  const { t } = useTranslate();
  const notApplicable = translateOr(t, "CORE_COMMON_NOT_APPLICABLE", "NA");
  const reportTitle = translateOr(t, "AMC_INSTALLATION_FORM", "Visit Report");
  const photosTitle = translateOr(t, "QC_INSTALLATION_AMC_INSTALLATION_FORM_IMAGES", "Visit Photos");

  if (!sections.length && !images.length) {
    return <NotApplicable />;
  }

  return (
    <div className="space-y-4">
      {sections.map((section, index) => (
        <LabeledValueGroup
          key={`${section.titleKey ?? "form"}-${index}`}
          title={section.titleKey ? translateOr(t, section.titleKey, section.titleKey) : reportTitle}
          // The form's labels and the answers are shown as the form gives them, not as keys.
          items={section.items.map((item) => ({ label: item.label, value: item.value || notApplicable }))}
        />
      ))}
      {images.length ? (
        <LabeledValueGroup title={photosTitle}>
          <ImageThumbnailGrid images={images.map((url) => ({ url }))} label={photosTitle} />
        </LabeledValueGroup>
      ) : null}
    </div>
  );
}

interface AmcVisitReportFileBodyProps {
  file: ReviewFile | null | undefined;
  /** The name it is shown and saved under: the facility's name, as installation-ui. */
  name: string;
  onDownload: (file: ReviewFile) => void;
  downloading: boolean;
}

/** The installation form submitted with the visit's report, or "NA" when there is none. */
export function AmcVisitReportFileBody({ file, name, onDownload, downloading }: Readonly<AmcVisitReportFileBodyProps>) {
  const { t } = useTranslate();
  if (!file) {
    return <NotApplicable />;
  }
  return (
    <DocumentTile
      file={{ ...file, name }}
      downloadLabel={translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
      onDownload={() => onDownload(file)}
      downloading={downloading}
    />
  );
}
