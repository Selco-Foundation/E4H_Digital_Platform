import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ReviewAssetGroup, SectionDocuments } from "@/shared";
import { AssetSectionBody } from "./asset-section-body";
import { InstallationImageSectionBody, ReportSectionBody, WarrantyCardSectionBody } from "./document-section-bodies";
import { toAuditTrailCheckpoints } from "./facility-review-header";

const t = (key: string) => key;

const emptyDocuments: SectionDocuments = {
  images: [],
  videos: [],
  installationImages: [],
  supportingDocuments: [],
  completionCertificates: [],
  handoverDocuments: [],
  warrantyCards: [],
};

describe("AssetSectionBody", () => {
  const asset: ReviewAssetGroup = {
    assetType: "PANEL",
    count: 2,
    system: "MAIN",
    capacity: "550 Wp",
    warrantyDuration: "5",
    items: [
      { serialNumber: "SN1", capacity: "550 Wp", isPotentialDuplicate: false, duplicateFacilityNames: [], imageUrls: [] },
      {
        serialNumber: "SN2",
        isPotentialDuplicate: true,
        duplicateFacilityNames: ["PHC Two", "PHC Three"],
        imageUrls: ["https://img/1"],
      },
    ],
  };

  it("shows the counts, specifications, details and each asset", () => {
    render(<AssetSectionBody asset={asset} />);

    expect(screen.getByText("5 Years")).toBeInTheDocument();
    expect(screen.getByText("PANEL 1")).toBeInTheDocument();
    expect(screen.getByText("PANEL 2")).toBeInTheDocument();
    expect(screen.getByText(/also used at facilities "PHC Two", "PHC Three"/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "PANEL 2 1" })).toBeInTheDocument();
  });

  it("adds the loaded photos and videos", () => {
    render(
      <AssetSectionBody
        asset={asset}
        documents={{ ...emptyDocuments, images: ["https://img/a"], videos: [{ url: "https://v/a", name: "x", size: "1 MB" }] }}
      />,
    );

    expect(screen.getByText("Images")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download Video 1.mp4" })).toBeInTheDocument();
  });
});

describe("document section bodies", () => {
  it("shows the report under its download name, then the other documents", async () => {
    const onDownload = vi.fn();
    const report = { url: "https://s/r.pdf", name: "r.pdf" };
    render(
      <ReportSectionBody
        documents={{
          ...emptyDocuments,
          report,
          completionCertificates: [{ url: "https://s/c.pdf", name: "c.pdf" }],
        }}
        reportName="PHC_Project.pdf"
        onDownloadReport={onDownload}
        downloading={false}
      />,
    );

    expect(screen.getByText("PHC_Project.pdf")).toBeInTheDocument();
    expect(screen.getByText("c.pdf")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Download PHC_Project.pdf" }));
    expect(onDownload).toHaveBeenCalledWith(report);
  });

  it("shows NA when no report was generated", () => {
    render(<ReportSectionBody documents={emptyDocuments} reportName="a.pdf" onDownloadReport={vi.fn()} downloading={false} />);

    expect(screen.getByText("NA")).toBeInTheDocument();
  });

  it("splits warranty cards into photos and documents", () => {
    render(
      <WarrantyCardSectionBody
        documents={{
          ...emptyDocuments,
          warrantyCards: [
            { url: "https://s/1.jpg", name: "1.jpg", fileType: "jpg" },
            { url: "https://s/2.pdf", name: "2.pdf", fileType: "pdf" },
          ],
        }}
      />,
    );

    expect(screen.getByRole("button", { name: "Warranty Card 1" })).toBeInTheDocument();
    expect(screen.getByText("2.pdf")).toBeInTheDocument();
  });

  it("shows an installation image's instruction and photos", () => {
    render(
      <InstallationImageSectionBody
        criterion={{ code: "SITE", shortTitle: "Site view", description: "From the gate" }}
        documents={{ ...emptyDocuments, installationImages: ["https://s/site.jpg"] }}
      />,
    );

    expect(screen.getByText("From the gate")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Site view 1" })).toBeInTheDocument();
  });
});

describe("toAuditTrailCheckpoints", () => {
  it("marks a step with reasons as a rejection and labels its sections", () => {
    expect(
      toAuditTrailCheckpoints(
        [
          {
            id: "1",
            status: "rejected",
            date: "01/01/2026",
            sections: [
              { section: "PANEL", sectionLabel: "Panel Summary", reasons: [{ reason: "A" }] },
              { section: "BATTERY", reasons: [{ reason: "B" }] },
            ],
          },
        ],
        t,
      ),
    ).toEqual([
      {
        id: "1",
        label: "rejected",
        date: "01/01/2026",
        rejected: true,
        sections: [
          { id: "PANEL", label: "Panel Summary", reasons: [{ reason: "A" }] },
          { id: "BATTERY", label: "BATTERY", reasons: [{ reason: "B" }] },
        ],
      },
    ]);
  });
});
