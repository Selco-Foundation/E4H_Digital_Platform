import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewAssetGroup, SectionDocuments } from "../../types/facility-review";
import { AssetSectionBody } from "./AssetSectionBody";
import { ConfirmReviewDialog } from "./ConfirmReviewDialog";
import { InstallationImageSectionBody, ReportSectionBody, WarrantyCardSectionBody } from "./DocumentSectionBodies";
import { toAuditTrailCheckpoints } from "./FacilityReviewHeader";
import { FacilityReviewSections } from "./FacilityReviewSections";
import { ReasonChips } from "./ReasonChips";
import { RejectionReasonDialog } from "./RejectionReasonDialog";
import { ReviewActionBar } from "./ReviewActionBar";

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

beforeEach(() => {
  Element.prototype.hasPointerCapture = Element.prototype.hasPointerCapture ?? (() => false);
  Element.prototype.setPointerCapture = Element.prototype.setPointerCapture ?? (() => {});
  Element.prototype.releasePointerCapture = Element.prototype.releasePointerCapture ?? (() => {});
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {});
});

describe("RejectionReasonDialog", () => {
  const options = [
    { code: "B", name: "Blurry" },
    { code: "OTHER", name: "Other" },
  ];

  it("saves the picked reason with its comment", async () => {
    const onSubmit = vi.fn();
    const onClose = vi.fn();
    render(<RejectionReasonDialog sectionTitle="Panel" options={options} onSubmit={onSubmit} onClose={onClose} />);

    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    await userEvent.click(screen.getByRole("combobox"));
    await userEvent.click(await screen.findByRole("option", { name: "Blurry" }));
    await userEvent.type(screen.getByRole("textbox"), "  Retake  ");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(onSubmit).toHaveBeenCalledWith({ reason: "Blurry", comment: "Retake" });
    expect(onClose).toHaveBeenCalled();
  });

  it("needs a comment for Other", async () => {
    const onSubmit = vi.fn();
    render(
      <RejectionReasonDialog
        sectionTitle="Panel"
        options={options}
        initialValue={{ reason: "Other", comment: "" }}
        onSubmit={onSubmit}
        onClose={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("deletes the reason being edited", async () => {
    const onDelete = vi.fn();
    render(
      <RejectionReasonDialog
        sectionTitle="Panel"
        options={options}
        initialValue={{ reason: "Blurry", comment: "" }}
        onSubmit={vi.fn()}
        onDelete={onDelete}
        onClose={vi.fn()}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Delete" }));

    expect(onDelete).toHaveBeenCalled();
  });
});

describe("ReasonChips", () => {
  it("opens a reason for editing and removes one from its cross", async () => {
    const onEdit = vi.fn();
    const onRemove = vi.fn();
    const reason = { id: "r1", reason: "Blurry", comment: "Retake" };
    render(<ReasonChips reasons={[reason]} onEdit={onEdit} onRemove={onRemove} />);

    await userEvent.click(screen.getByRole("button", { name: "Blurry — Retake" }));
    await userEvent.click(screen.getByRole("button", { name: "Delete Blurry" }));

    expect(onEdit).toHaveBeenCalledWith(reason);
    expect(onRemove).toHaveBeenCalledWith("r1");
  });
});

describe("ReviewActionBar", () => {
  it("enables only Approve without reasons, and only Reject with them", () => {
    const { rerender } = render(
      <ReviewActionBar hasAnyReason={false} isSubmitting={false} onApprove={vi.fn()} onReject={vi.fn()} />,
    );
    expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Reject" })).toBeDisabled();

    rerender(<ReviewActionBar hasAnyReason isSubmitting={false} onApprove={vi.fn()} onReject={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reject" })).toBeEnabled();
  });
});

describe("ConfirmReviewDialog", () => {
  it("names the facility and warns the decision can't be undone", async () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmReviewDialog decision="reject" facilityName="PHC One" isSubmitting={false} onCancel={vi.fn()} onConfirm={onConfirm} />,
    );

    expect(screen.getByText(/reject the installation report of PHC One/)).toBeInTheDocument();
    expect(screen.getByText("This action cannot be reversed.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it("is closed without a decision", () => {
    render(<ConfirmReviewDialog decision={null} facilityName="PHC" isSubmitting={false} onCancel={vi.fn()} onConfirm={vi.fn()} />);

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});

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

describe("FacilityReviewSections", () => {
  const props = {
    t,
    sections: [
      { key: "PANEL", kind: "asset" as const, asset: { assetType: "PANEL", count: 1, items: [] } },
      { key: "INSTALLATION_IMAGE_SITE", kind: "image" as const, criterion: { code: "SITE", shortTitle: "Site view" } },
    ],
    expanded: [],
    onExpandedChange: vi.fn(),
    documents: {},
    reasons: {},
    reasonOptions: [
      { code: "B", name: "Blurry" },
      { code: "W", name: "Wrong" },
    ],
    canEditReasons: true,
    onAddReason: vi.fn(),
    onEditReason: vi.fn(),
    onRemoveReason: vi.fn(),
    reportName: "a.pdf",
    onDownloadReport: vi.fn(),
    downloadingReport: false,
  };

  it("titles each section and opens one on request", async () => {
    const onExpandedChange = vi.fn();
    render(<FacilityReviewSections {...props} onExpandedChange={onExpandedChange} />);

    await userEvent.click(screen.getByRole("button", { name: "PANEL" }));

    expect(screen.getByRole("button", { name: "Site view" })).toBeInTheDocument();
    expect(onExpandedChange).toHaveBeenCalledWith("PANEL", true);
  });

  it("adds a reason to a section, leaving out the reasons it already has", async () => {
    const onAddReason = vi.fn();
    render(
      <FacilityReviewSections
        {...props}
        reasons={{ PANEL: [{ id: "r1", reason: "Blurry", comment: "" }] }}
        onAddReason={onAddReason}
      />,
    );

    await userEvent.click(screen.getAllByRole("button", { name: "Add Rejection Reason" })[0]);
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("combobox"));

    expect(screen.queryByRole("option", { name: "Blurry" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("option", { name: "Wrong" }));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onAddReason).toHaveBeenCalledWith("PANEL", { reason: "Wrong", comment: "" });
  });

  it("hides the reason controls when the reviewer can't decide", () => {
    render(
      <FacilityReviewSections {...props} canEditReasons={false} reasons={{ PANEL: [{ id: "r1", reason: "Blurry", comment: "" }] }} />,
    );

    expect(screen.queryByRole("button", { name: "Add Rejection Reason" })).not.toBeInTheDocument();
    expect(screen.queryByText("Blurry")).not.toBeInTheDocument();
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
