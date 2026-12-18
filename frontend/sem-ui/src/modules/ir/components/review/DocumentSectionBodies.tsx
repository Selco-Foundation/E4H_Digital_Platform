import { translateOr, useTranslate } from "@/shared";
import { DocumentTile, ImageThumbnailGrid, LabeledValueGroup } from "@/ui";
import type { InstallationImageCriterion, ReviewFile, SectionDocuments } from "../../types/facility-review";
import { isImageFile } from "../../utils/review-documents";

function NotApplicable() {
  const { t } = useTranslate();
  return <p className="text-body-9 text-neutral-500">{translateOr(t, "CORE_COMMON_NOT_APPLICABLE", "NA")}</p>;
}

function FileList({ title, files }: { title: string; files: ReviewFile[] }) {
  const { t } = useTranslate();
  if (!files.length) return null;
  return (
    <LabeledValueGroup title={title}>
      <div className="flex flex-wrap gap-3">
        {files.map((file, index) => (
          <DocumentTile
            key={`${file.url}-${index}`}
            file={file}
            downloadLabel={translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
          />
        ))}
      </div>
    </LabeledValueGroup>
  );
}

interface ReportSectionBodyProps {
  documents?: SectionDocuments;
  /** The completion report's download name. */
  reportName: string;
  onDownloadReport: (report: ReviewFile) => void;
  downloading: boolean;
}

/**
 * The completion report generated from the bill of materials, saved under the facility's name, then
 * the certificates, handover documents and supporting documents the field team attached.
 */
export function ReportSectionBody({ documents, reportName, onDownloadReport, downloading }: ReportSectionBodyProps) {
  const { t } = useTranslate();
  const report = documents?.report;

  // As in installation-ui, the other documents are shown alongside the generated report only.
  if (!report) {
    return <NotApplicable />;
  }

  return (
    <div className="space-y-4">
      <DocumentTile
        file={{ ...report, name: reportName }}
        downloadLabel={translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
        onDownload={() => onDownloadReport(report)}
        downloading={downloading}
      />
      <FileList
        title={translateOr(t, "INSTALLATION_COMPLETION_CERTIFICATE", "Installation Completion Certificate")}
        files={documents.completionCertificates}
      />
      <FileList
        title={translateOr(t, "ASSET_HANDOVER_DOCUMENT", "Asset Handover Document")}
        files={documents.handoverDocuments}
      />
      <FileList
        title={translateOr(t, "SUPPORTING_DOCUMENTS", "Supporting Documents")}
        files={documents.supportingDocuments}
      />
    </div>
  );
}

/** The warranty cards: photos as thumbnails, other files as documents. */
export function WarrantyCardSectionBody({ documents }: { documents?: SectionDocuments }) {
  const { t } = useTranslate();
  const files = documents?.warrantyCards ?? [];
  const images = files.filter(isImageFile);
  const others = files.filter((file) => !isImageFile(file));

  if (!files.length) {
    return <NotApplicable />;
  }

  return (
    <div className="space-y-4">
      <ImageThumbnailGrid label={translateOr(t, "QC_WARRANTY_CARD", "Warranty Card")} images={images.map((file) => ({ url: file.url }))} />
      {others.length ? (
        <div className="flex flex-wrap gap-3">
          {others.map((file, index) => (
            <DocumentTile
              key={`${file.url}-${index}`}
              file={file}
              downloadLabel={translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

interface InstallationImageSectionBodyProps {
  criterion: InstallationImageCriterion;
  documents?: SectionDocuments;
}

/** The photos taken for one installation image, under the instruction the field team saw. */
export function InstallationImageSectionBody({ criterion, documents }: InstallationImageSectionBodyProps) {
  const images = documents?.installationImages ?? [];

  return (
    <div className="space-y-3">
      {/* MDMS free text: shown as it is. */}
      {criterion.description ? <p className="text-body-9 text-neutral-600">{criterion.description}</p> : null}
      {images.length ? (
        <ImageThumbnailGrid label={criterion.shortTitle} images={images.map((url) => ({ url }))} />
      ) : (
        <NotApplicable />
      )}
    </div>
  );
}
