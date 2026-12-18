import { describe, expect, it } from "vitest";
import {
  formatFileSize,
  groupSectionDocuments,
  hasReportDocuments,
  hasWarrantyCard,
  installationImageSection,
  isImageFile,
  isMediaDocument,
  isSectionDocument,
  sectionDocuments,
  toReviewFile,
} from "./review-documents";

const headers = (overrides: Partial<Record<"contentDisposition" | "contentType" | "contentLength", string | null>> = {}) => ({
  contentDisposition: null,
  contentType: null,
  contentLength: null,
  ...overrides,
});

describe("isSectionDocument", () => {
  it("matches an asset section's photos and videos only", () => {
    expect(isSectionDocument("PANEL-IMAGE", "PANEL")).toBe(true);
    expect(isSectionDocument("panel-video", "PANEL")).toBe(true);
    expect(isSectionDocument("PANEL-INVOICE", "PANEL")).toBe(false);
    expect(isSectionDocument("BATTERY-IMAGE", "PANEL")).toBe(false);
  });

  it("matches the report section's four document types", () => {
    for (const type of [
      "INSTALLATION_REPORT",
      "INSTALLATION_REPORT_BOM",
      "INSTALLATION_COMPLETION_CERTIFICATE",
      "ASSET_HANDOVER_DOCUMENT",
    ]) {
      expect(isSectionDocument(type, "INSTALLATION_COMPLETION_REPORT")).toBe(true);
    }
    expect(isSectionDocument("WARRANTY_CARD", "INSTALLATION_COMPLETION_REPORT")).toBe(false);
  });

  it("matches the warranty card and each installation image by its code", () => {
    expect(isSectionDocument("WARRANTY_CARD", "WARRANTY_CARD")).toBe(true);
    expect(isSectionDocument("INSTALLATION_IMAGE-site_view", installationImageSection("SITE_VIEW"))).toBe(true);
    expect(isSectionDocument("INSTALLATION_IMAGE-EARTHING", installationImageSection("SITE_VIEW"))).toBe(false);
  });

  it("never matches a document without a type", () => {
    expect(isSectionDocument(undefined, "PANEL")).toBe(false);
  });
});

describe("sectionDocuments", () => {
  const documents = [
    { documentType: "PANEL-IMAGE", fileStoreId: "f1" },
    { documentType: "PANEL-IMAGE" },
    { documentType: "BATTERY-IMAGE", fileStoreId: "f2" },
  ];

  it("returns the section's stored documents after a submission", () => {
    expect(sectionDocuments("SUBMIT_REPORT_B", documents, "PANEL")).toEqual([documents[0]]);
  });

  it("returns none when the latest step isn't the field team's submission", () => {
    expect(sectionDocuments("ASSIGN", documents, "PANEL")).toEqual([]);
    expect(sectionDocuments(undefined, documents, "PANEL")).toEqual([]);
  });
});

describe("hasReportDocuments / hasWarrantyCard", () => {
  it("say whether the report and warranty card sections apply", () => {
    expect(hasReportDocuments([{ documentType: "installation_report_bom" }])).toBe(true);
    expect(hasReportDocuments([{ documentType: "PANEL-IMAGE" }])).toBe(false);
    expect(hasWarrantyCard([{ documentType: "WARRANTY_CARD" }])).toBe(true);
    expect(hasWarrantyCard([])).toBe(false);
  });
});

describe("isMediaDocument", () => {
  it("is true for photos and videos", () => {
    expect(isMediaDocument("PANEL-IMAGE")).toBe(true);
    expect(isMediaDocument("INSTALLATION_IMAGE-X")).toBe(true);
    expect(isMediaDocument("PANEL-VIDEO")).toBe(true);
    expect(isMediaDocument("WARRANTY_CARD")).toBe(false);
  });
});

describe("formatFileSize", () => {
  it("formats bytes in the largest whole unit", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5 MB");
    expect(formatFileSize(0)).toBe("");
  });
});

describe("toReviewFile", () => {
  it("takes the name from the download header, and the type and size from the others", () => {
    expect(
      toReviewFile(
        "https://store/abc/file.pdf?sig=1",
        headers({
          contentDisposition: 'attachment; filename="Report.pdf"',
          contentType: "application/pdf",
          contentLength: "2048",
        }),
      ),
    ).toEqual({ url: "https://store/abc/file.pdf?sig=1", name: "Report.pdf", fileType: "pdf", size: "2 KB" });
  });

  it("falls back to the URL's name and an unknown type", () => {
    expect(toReviewFile("https://store/abc/my%20file.bin?sig=1")).toEqual({
      url: "https://store/abc/my%20file.bin?sig=1",
      name: "my file.bin",
      fileType: "unknown",
      size: undefined,
    });
  });
});

describe("groupSectionDocuments", () => {
  it("sorts each document into what its section shows", () => {
    const grouped = groupSectionDocuments([
      { documentType: "PANEL-IMAGE", url: "u1" },
      { documentType: "PANEL-VIDEO", url: "u2", headers: headers({ contentLength: "1024" }) },
      { documentType: "INSTALLATION_IMAGE-SITE", url: "u3" },
      { documentType: "INSTALLATION_REPORT", url: "https://s/u4.pdf" },
      { documentType: "INSTALLATION_REPORT_BOM", url: "https://s/u5.pdf" },
      { documentType: "INSTALLATION_COMPLETION_CERTIFICATE", url: "https://s/u6.pdf" },
      { documentType: "ASSET_HANDOVER_DOCUMENT", url: "https://s/u7.pdf" },
      { documentType: "WARRANTY_CARD", url: "https://s/u8.jpg" },
    ]);

    expect(grouped.images).toEqual(["u1"]);
    expect(grouped.videos).toEqual([expect.objectContaining({ url: "u2", size: "1 KB" })]);
    expect(grouped.installationImages).toEqual(["u3"]);
    expect(grouped.supportingDocuments.map((file) => file.name)).toEqual(["u4.pdf"]);
    expect(grouped.report?.name).toBe("u5.pdf");
    expect(grouped.completionCertificates.map((file) => file.name)).toEqual(["u6.pdf"]);
    expect(grouped.handoverDocuments.map((file) => file.name)).toEqual(["u7.pdf"]);
    expect(grouped.warrantyCards.map((file) => file.name)).toEqual(["u8.jpg"]);
  });
});

describe("isImageFile", () => {
  it("reads the type, else the name's extension", () => {
    expect(isImageFile({ url: "u", name: "card", fileType: "png" })).toBe(true);
    expect(isImageFile({ url: "u", name: "card.JPEG", fileType: "unknown" })).toBe(true);
    expect(isImageFile({ url: "u", name: "card.pdf", fileType: "pdf" })).toBe(false);
  });
});
