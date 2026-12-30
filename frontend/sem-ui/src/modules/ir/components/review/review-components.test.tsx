import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewAssetGroup, SectionDocuments } from "@/shared";
import { ConfirmReviewDialog } from "./ConfirmReviewDialog";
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
