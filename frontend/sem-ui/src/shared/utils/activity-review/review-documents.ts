import type { WorkflowDocument } from "../../types/activity-facility";
import type { ReviewFile, SectionDocuments } from "../../types/facility-review";
import type { FileHeaders } from "../../api/file-details";

export const REPORT_SECTION = "INSTALLATION_COMPLETION_REPORT";
export const WARRANTY_CARD_SECTION = "WARRANTY_CARD";
const INSTALLATION_IMAGE_PREFIX = "INSTALLATION_IMAGE";

const REPORT_DOCUMENT_TYPES = [
  "INSTALLATION_REPORT",
  "INSTALLATION_REPORT_BOM",
  "INSTALLATION_COMPLETION_CERTIFICATE",
  "ASSET_HANDOVER_DOCUMENT",
];

// The latest step's documents are the field team's submission only after these actions.
const ACTIONS_WITH_SUBMITTED_DOCUMENTS = [
  "SUBMIT_REPORT_A",
  "SUBMIT_REPORT_B",
  "APPROVE",
  "REJECT_AND_ASSIGN_FOR_FIELD_QC",
  "FLAG_FOR_QC",
];

const upper = (value: string | undefined) => (value ?? "").toUpperCase();

/** The review section of an installation image, e.g. INSTALLATION_IMAGE_SITE_VIEW. */
export function installationImageSection(code: string): string {
  return `${INSTALLATION_IMAGE_PREFIX}_${code}`.toUpperCase();
}

export function hasReportDocuments(documents: WorkflowDocument[]): boolean {
  return documents.some((document) => REPORT_DOCUMENT_TYPES.includes(upper(document.documentType)));
}

export function hasWarrantyCard(documents: WorkflowDocument[]): boolean {
  return documents.some((document) => upper(document.documentType) === WARRANTY_CARD_SECTION);
}

/** Whether a document belongs to a review section. Asset documents are `<ASSET>-IMAGE…` / `<ASSET>-VIDEO…`. */
export function isSectionDocument(documentType: string | undefined, section: string): boolean {
  const type = upper(documentType);
  const selected = upper(section);
  if (!type) return false;

  if (selected === REPORT_SECTION) return REPORT_DOCUMENT_TYPES.includes(type);
  if (selected === WARRANTY_CARD_SECTION) return type === WARRANTY_CARD_SECTION;
  if (selected.startsWith(INSTALLATION_IMAGE_PREFIX)) {
    // `INSTALLATION_IMAGE-<code>`.
    return type.includes(INSTALLATION_IMAGE_PREFIX) && selected === installationImageSection(type.split("-")[1] ?? "");
  }
  return type.split("-")[0] === selected && (type.includes("IMAGE") || type.includes("VIDEO"));
}

/** A section's documents, or none when the latest step isn't the field team's submission. */
export function sectionDocuments(
  latestAction: string | undefined,
  documents: WorkflowDocument[],
  section: string,
): WorkflowDocument[] {
  if (!ACTIONS_WITH_SUBMITTED_DOCUMENTS.includes(latestAction ?? "")) {
    return [];
  }
  return documents.filter((document) => document.fileStoreId && isSectionDocument(document.documentType, section));
}

/** Photos and videos are shown as they are; other files also need their name and size. */
export function isMediaDocument(documentType: string | undefined): boolean {
  const type = upper(documentType);
  return type.includes("IMAGE") || type.includes("VIDEO");
}

const EXTENSION_BY_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "text/csv": "csv",
  "image/png": "png",
  "image/jpeg": "jpg",
  "application/zip": "zip",
};

/** 1536 → "1.5 KB". */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return "";
  }
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${Number((bytes / 1024 ** index).toFixed(2))} ${units[index]}`;
}

/** A file's name from its download header, else from its URL; its type and size from the headers. */
export function toReviewFile(url: string, headers?: FileHeaders): ReviewFile {
  let name = decodeURIComponent(url.split("?")[0].split("/").pop() ?? "");
  const match = headers?.contentDisposition?.match(/filename="?([^"]+)"?/);
  if (match) {
    name = match[1];
  }
  const contentType = headers?.contentType?.split(";")[0].trim() ?? "";
  const length = Number(headers?.contentLength);

  return {
    url,
    name,
    fileType: EXTENSION_BY_MIME[contentType] ?? "unknown",
    size: headers?.contentLength ? formatFileSize(length) || undefined : undefined,
  };
}

export interface LoadedDocument {
  documentType: string;
  url: string;
  headers?: FileHeaders;
}

/** A section's loaded documents, sorted into what the section shows. */
export function groupSectionDocuments(documents: LoadedDocument[]): SectionDocuments {
  const grouped: SectionDocuments = {
    images: [],
    videos: [],
    installationImages: [],
    supportingDocuments: [],
    completionCertificates: [],
    handoverDocuments: [],
    warrantyCards: [],
  };

  for (const document of documents) {
    const type = upper(document.documentType);
    const file = () => toReviewFile(document.url, document.headers);

    if (type.includes(INSTALLATION_IMAGE_PREFIX)) grouped.installationImages.push(document.url);
    else if (type.includes("IMAGE")) grouped.images.push(document.url);
    else if (type.includes("VIDEO")) grouped.videos.push(file());
    else if (type === "INSTALLATION_REPORT") grouped.supportingDocuments.push(file());
    else if (type === "INSTALLATION_REPORT_BOM") grouped.report = file();
    else if (type === "INSTALLATION_COMPLETION_CERTIFICATE") grouped.completionCertificates.push(file());
    else if (type === "ASSET_HANDOVER_DOCUMENT") grouped.handoverDocuments.push(file());
    else if (type === WARRANTY_CARD_SECTION) grouped.warrantyCards.push(file());
  }

  return grouped;
}

const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg"];

/** Whether a file is a photo, from its type or else its name. */
export function isImageFile(file: ReviewFile): boolean {
  const extension =
    file.fileType && file.fileType !== "unknown" ? file.fileType : (file.name.split(".").pop() ?? "");
  return IMAGE_EXTENSIONS.includes(extension.toLowerCase());
}
