import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../hooks/use-ticket-action-options", () => ({ useTicketActionOptions: vi.fn() }));
vi.mock("../../hooks/use-ticket-uploads", () => ({ useTicketUploads: vi.fn() }));
vi.mock("../../hooks/use-assessed-issue-options", () => ({ useAssessedIssueOptions: vi.fn() }));

import { useTicketActionOptions } from "../../hooks/use-ticket-action-options";
import { useTicketUploads } from "../../hooks/use-ticket-uploads";
import { useAssessedIssueOptions } from "../../hooks/use-assessed-issue-options";
import type { Incident } from "../../types/incident-details";
import { TicketActionDialog, type ActionContext } from "./TicketActionDialog";

const incident: Incident = {
  tenantId: "ka",
  incidentId: "KA-1",
  applicationStatus: "RESOLVED",
  incidentType: "Battery",
  incidentSubType: "Burnt",
};
const realUploads = await vi.importActual<typeof import("../../hooks/use-ticket-uploads")>("../../hooks/use-ticket-uploads");
const context: ActionContext = { selfUuid: "me", assigneeRoles: ["VENDOR"] };

function options(overrides: Partial<ReturnType<typeof useTicketActionOptions>> = {}) {
  vi.mocked(useTicketActionOptions).mockReturnValue({ reasons: [], assignees: [], isLoading: false, ...overrides });
}

beforeEach(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  options();
  vi.mocked(useTicketUploads).mockImplementation(realUploads.useTicketUploads);
  vi.mocked(useAssessedIssueOptions).mockImplementation((type) => ({
    types: [
      { value: "Battery", label: "Battery" },
      { value: "Inverter", label: "Inverter" },
    ],
    subTypes:
      type === "Battery"
        ? [
            { value: "Burnt", label: "Burnt" },
            { value: "NotCharging", label: "Not charging" },
          ]
        : type === "Inverter"
          ? [{ value: "NoDisplay", label: "No display" }]
          : [],
    isLoading: false,
  }));
});

describe("TicketActionDialog", () => {
  it("reopens with a reason and a comment, both required", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    options({ reasons: [{ code: "CS_REOPEN_OPTION_ONE", label: "Not fixed", wantsComment: false }] });
    render(<TicketActionDialog action="REOPEN" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />);

    expect(screen.getByRole("heading", { name: "Reopen" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Please select a reason");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();

    await user.click(screen.getByRole("combobox", { name: /Reason/ }));
    await user.click(screen.getByRole("option", { name: "Not fixed" }));
    expect(screen.getByRole("status")).toHaveTextContent("Please enter comments");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();

    await user.type(screen.getByLabelText(/Comments/), "  Still not charging  ");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(onSubmit).toHaveBeenCalledWith({
      assigneeUuid: undefined,
      comments: "Still not charging",
      documents: [],
      reason: { code: "CS_REOPEN_OPTION_ONE", label: "Not fixed", wantsComment: false },
      oow: undefined,
      spc: undefined,
    });
  });

  it("assigns to the picked employee", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    options({ assignees: [{ uuid: "v1", name: "vendor1" }] });
    render(<TicketActionDialog action="ASSIGN" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />);

    await user.click(screen.getByRole("combobox", { name: /Vendor name/i }));
    await user.click(screen.getByRole("option", { name: "vendor1" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ assigneeUuid: "v1" }));
  });

  it("offers the CRM the assessed issue on a new ticket's Resolve, but not on Decline", () => {
    const newTicket = { ...context, currentState: "PENDINGFORASSIGNMENT" };
    const { unmount } = render(
      <TicketActionDialog action="RESOLVE" incident={incident} context={newTicket} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />,
    );
    expect(screen.getByRole("group", { name: /Assessed issue/ })).toBeInTheDocument();
    expect(screen.getByText("Was the problem different from what was reported? Select the assessed issue.")).toBeInTheDocument();
    unmount();

    render(<TicketActionDialog action="REJECT" incident={incident} context={newTicket} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.queryByRole("group", { name: /Assessed issue/ })).not.toBeInTheDocument();
  });

  it("gives the vendor their prompt, pre-filled with the current assessed issue", () => {
    const assessed = { ...incident, additionalDetail: { assessedIssue: { type: "Inverter", subType: "NoDisplay" } } };
    render(<TicketActionDialog action="SPARE_PART_NEEDED" incident={assessed} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);

    expect(screen.getByText("Was the problem different from what was reported? Update it here if so.")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Issue Type" })).toHaveTextContent("Inverter");
    expect(screen.getByRole("combobox", { name: "Issue Sub-Type" })).toHaveTextContent("No display");
  });

  it("needs a sub-type once a type is picked, then sends the assessed issue", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    options({ assignees: [{ uuid: "v1", name: "vendor1" }] });
    render(<TicketActionDialog action="ASSIGN" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />);

    await user.click(screen.getByRole("combobox", { name: /Vendor name/i }));
    await user.click(screen.getByRole("option", { name: "vendor1" }));
    await user.click(screen.getByRole("combobox", { name: "Issue Type" }));
    await user.click(screen.getByRole("option", { name: "Battery" }));
    expect(screen.getByRole("status")).toHaveTextContent("Select the issue sub-type");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();

    await user.click(screen.getByRole("combobox", { name: "Issue Sub-Type" }));
    await user.click(screen.getByRole("option", { name: "Not charging" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ assigneeUuid: "v1", assessedIssue: { type: "Battery", subType: "NotCharging" } }),
    );
  });

  it("rejects to the user themself", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    options({ reasons: [{ code: "DUPLICATE", label: "Duplicate", wantsComment: false }] });
    render(<TicketActionDialog action="REJECT" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />);

    await user.click(screen.getByRole("combobox", { name: /Reason/ }));
    await user.click(screen.getByRole("option", { name: "Duplicate" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ assigneeUuid: "me" }));
  });

  it("asks for the out of warranty answers and a quotation instead of a comment", () => {
    render(<TicketActionDialog action="OUT_OF_WARRANTY" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/Issue observed/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Fix required/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Component cost/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Transport cost/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Comments/)).not.toBeInTheDocument();
    expect(screen.getByText("Quotation Document")).toBeInTheDocument();
    expect(screen.getByText("Tap to upload files")).toBeInTheDocument();
    expect(screen.queryByText("Upload Videos")).not.toBeInTheDocument();

    expect(screen.getByRole("status")).toHaveTextContent("Enter 10 to 500 characters");
    expect(screen.getByRole("button", { name: "Out of Warranty" })).toBeDisabled();
  });

  it("updates the read-only total as the costs are typed, and sends the answers", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    vi.mocked(useTicketUploads).mockImplementation((overrides) => ({
      ...realUploads.useTicketUploads(overrides),
      doneCount: (kind) => (kind === "document" ? 1 : 0),
    }));
    render(<TicketActionDialog action="OUT_OF_WARRANTY" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />);
    const total = screen.getByLabelText(/Total cost/);

    expect(total).toHaveAttribute("readonly");
    expect(total).toHaveValue("-");
    await user.type(screen.getByLabelText(/Issue observed/), "Battery cells swollen");
    await user.type(screen.getByLabelText(/Fix required/), "Replace the battery bank");
    await user.type(screen.getByLabelText(/Component cost/), "12000");
    expect(total).toHaveValue("-");
    expect(screen.getByRole("status")).toHaveTextContent("Enter a whole rupee amount greater than 0");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText(/Transport cost/), "800");
    expect(total).toHaveValue("12800");

    await user.click(screen.getByRole("button", { name: "Out of Warranty" }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        oow: { issueObserved: "Battery cells swollen", fixRequired: "Replace the battery bank", componentCost: "12000", transportCost: "800" },
      }),
    );
  });

  it("marks a cost that isn't a whole rupee amount in red under its box, and shows no total for it", async () => {
    const user = userEvent.setup();
    render(<TicketActionDialog action="OUT_OF_WARRANTY" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    const component = screen.getByLabelText(/Component cost/);

    await user.type(screen.getByLabelText(/Transport cost/), "800");
    for (const bad of ["88.5", "0", "-5"]) {
      await user.clear(component);
      await user.type(component, bad);
      expect(screen.getByRole("alert")).toHaveTextContent("Enter a whole rupee amount greater than 0");
      expect(component).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByLabelText(/Total cost/)).toHaveValue("-");
    }

    await user.clear(component);
    await user.type(component, "88");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Total cost/)).toHaveValue("888");
  });

  it("stops a cost at 15 digits, so a long amount is never marked invalid", async () => {
    const user = userEvent.setup();
    render(<TicketActionDialog action="OUT_OF_WARRANTY" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    const component = screen.getByLabelText(/Component cost/);

    await user.type(component, "12345678901234567");

    expect(component).toHaveValue(123456789012345);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says in red under the total when the two costs come to more than 1 crore", async () => {
    const user = userEvent.setup();
    render(<TicketActionDialog action="OUT_OF_WARRANTY" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    const transport = screen.getByLabelText(/Transport cost/);

    await user.type(screen.getByLabelText(/Component cost/), "9999000");
    await user.type(transport, "1001");
    expect(screen.getByRole("alert")).toHaveTextContent("The total cost can't be more than ₹1,00,00,000");
    expect(screen.getByLabelText(/Total cost/)).toHaveAttribute("aria-invalid", "true");

    await user.clear(transport);
    await user.type(transport, "1000");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says how many videos the action takes under the video box", () => {
    const { unmount } = render(
      <TicketActionDialog action="REOPEN" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />,
    );
    expect(screen.getByText("Videos (MP4, MOV, AVI, WMV) up to 50 MB each, at most 2")).toBeInTheDocument();
    unmount();

    render(
      <TicketActionDialog
        action="REJECT"
        incident={incident}
        context={{ ...context, currentState: "OUT_OF_SCOPE" }}
        isSubmitting={false}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByText("Videos (MP4, MOV, AVI, WMV) up to 50 MB each, at most 1")).toBeInTheDocument();
  });

  it("asks for spare part photos as images, with a video box beside them", () => {
    render(<TicketActionDialog action="SPARE_PART_NEEDED" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Spare-Part Change" })).toBeInTheDocument();
    expect(screen.getByText("Photos or videos of the faulty part")).toBeInTheDocument();
    expect(screen.getByText("Tap to upload images")).toBeInTheDocument();
    expect(screen.getByText("Tap to upload videos")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Spare Part Change" })).toBeDisabled();
  });

  it("sends the spare part answers trimmed once both are long enough and a file has uploaded", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    let videosDone = 0;
    vi.mocked(useTicketUploads).mockImplementation((overrides) => ({
      ...realUploads.useTicketUploads(overrides),
      doneCount: (kind) => (kind === "video" ? videosDone : 0),
    }));
    const dialog = () => (
      <TicketActionDialog action="SPARE_PART_NEEDED" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />
    );
    const { rerender } = render(dialog());
    const submit = () => screen.getByRole("button", { name: "Spare Part Change" });

    await user.type(screen.getByLabelText(/Issue observed/), " Charge controller burnt ");
    await user.type(screen.getByLabelText(/Spare part to replace/), "Fuse");
    expect(screen.getByRole("status")).toHaveTextContent("Enter the spare part in 5 to 100 characters");
    await user.type(screen.getByLabelText(/Spare part to replace/), "s ");
    expect(screen.getByRole("status")).toHaveTextContent("Please upload a document");
    expect(submit()).toBeDisabled();

    videosDone = 1;
    rerender(dialog());
    expect(submit()).toBeEnabled();
    await user.click(submit());
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ spc: { issueObserved: "Charge controller burnt", sparePartToReplace: "Fuses" } }),
    );
  });

  it("shows the last spare part submission above the costs on Out of Warranty after a spare part", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    vi.mocked(useTicketUploads).mockImplementation((overrides) => ({
      ...realUploads.useTicketUploads(overrides),
      doneCount: (kind) => (kind === "document" ? 1 : 0),
    }));
    const withSparePart: ActionContext = {
      ...context,
      sparePartSubmission: {
        issueObserved: "Charge controller burnt",
        sparePartToReplace: "Charge controller",
        images: ["https://files/part.jpg"],
        videos: [],
      },
    };
    render(<TicketActionDialog action="OOW_SPARE_PART" incident={incident} context={withSparePart} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />);

    const summary = screen.getByRole("region", { name: "Spare-part change details" });
    expect(summary).toHaveTextContent("Charge controller burnt");
    expect(summary).toHaveTextContent("Charge controller");
    expect(summary.querySelector('img[src="https://files/part.jpg"]')).not.toBeNull();
    expect(screen.queryByLabelText(/Issue observed/)).not.toBeInTheDocument();
    expect(screen.getByText("Quotation Document")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Component cost/), "12000");
    await user.type(screen.getByLabelText(/Transport cost/), "800");
    expect(screen.getByLabelText(/Total cost/)).toHaveValue("12800");
    await user.type(screen.getByLabelText(/Comments/), "Approve soon");
    await user.click(screen.getByRole("button", { name: "Out of Warranty" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ comments: "Approve soon", oow: expect.objectContaining({ componentCost: "12000", transportCost: "800" }) }),
    );
  });

  it("asks a revised quotation for the costs and a quotation, with no comment", () => {
    render(<TicketActionDialog action="SUBMIT_UPDATED_QUOTATION" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText(/Component cost/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Comments/)).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Spare-part change details" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  });

  it("starts a revised quotation from the last answers", () => {
    const last = { issueObserved: "Battery cells swollen", fixRequired: "Replace the battery bank", componentCost: 12000, transportCost: 800 };
    const withAnswers = { ...incident, additionalDetail: { oowResponses: [last] } };
    render(<TicketActionDialog action="SUBMIT" incident={withAnswers} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText(/Issue observed/)).toHaveValue("Battery cells swollen");
    expect(screen.getByLabelText(/Component cost/)).toHaveValue(12000);
    expect(screen.getByLabelText(/Total cost/)).toHaveValue("12800");
  });

  it("closes on Cancel and holds both buttons while sending", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const { rerender } = render(
      <TicketActionDialog action="CLOSE" incident={incident} context={context} isSubmitting={false} onClose={onClose} onSubmit={vi.fn()} />,
    );
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();

    rerender(<TicketActionDialog action="CLOSE" incident={incident} context={context} isSubmitting onClose={onClose} onSubmit={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });

  it("keeps Submit off until the form is valid and every upload is done", async () => {
    const user = userEvent.setup();
    let uploading = true;
    vi.mocked(useTicketUploads).mockImplementation((overrides) => ({
      ...realUploads.useTicketUploads(overrides),
      isUploading: uploading,
    }));
    const dialog = () => (
      <TicketActionDialog action="CLOSE" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />
    );
    const { rerender } = render(dialog());

    expect(screen.getByText("Upload Videos")).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Comments/), "Fixed on site");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();

    uploading = false;
    rerender(dialog());
    expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled();
  });

  it("keeps the CRM's Resolve off until Resolved By is picked and a file has finished uploading", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    let documentsDone = 0;
    let uploading = false;
    vi.mocked(useTicketUploads).mockImplementation((overrides) => ({
      ...realUploads.useTicketUploads(overrides),
      isUploading: uploading,
      doneCount: (kind) => (kind === "document" ? documentsDone : 0),
    }));
    options({ reasons: [{ code: "RESOLVED_BY_SELCO_CRM", label: "SELCO CRM", wantsComment: false }] });
    const crm = { ...context, currentState: "PENDINGFORASSIGNMENT" };
    const dialog = () => (
      <TicketActionDialog action="RESOLVE" incident={incident} context={crm} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />
    );
    const { rerender } = render(dialog());
    const resolve = () => screen.getByRole("button", { name: "Resolve" });

    expect(screen.getByRole("status")).toHaveTextContent("Select who resolved the issue");
    expect(resolve()).toBeDisabled();

    await user.click(screen.getByRole("combobox", { name: /Resolved By/ }));
    await user.click(screen.getByRole("option", { name: "SELCO CRM" }));
    expect(screen.getByRole("status")).toHaveTextContent("Please upload a document");
    expect(resolve()).toBeDisabled();

    documentsDone = 1;
    uploading = true;
    rerender(dialog());
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(resolve()).toBeDisabled();

    uploading = false;
    rerender(dialog());
    expect(resolve()).toBeEnabled();
    await user.click(resolve());
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ reason: expect.objectContaining({ code: "RESOLVED_BY_SELCO_CRM" }) }));
  });

  it("keeps the vendor's Resolve off until both answers are 10+ characters and a proof has finished uploading", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    let documentsDone = 0;
    let uploading = false;
    vi.mocked(useTicketUploads).mockImplementation((overrides) => ({
      ...realUploads.useTicketUploads(overrides),
      isUploading: uploading,
      doneCount: (kind) => (kind === "document" ? documentsDone : 0),
    }));
    const vendor = { ...context, currentState: "PENDINGRESOLUTION" };
    const dialog = () => (
      <TicketActionDialog action="RESOLVE" incident={incident} context={vendor} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />
    );
    const { rerender } = render(dialog());
    const resolve = () => screen.getByRole("button", { name: "Resolve" });

    expect(screen.queryByLabelText(/Comments/)).not.toBeInTheDocument();
    expect(screen.getByText("Proof showing the facility representative's signature")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Enter 10 to 500 characters");
    expect(resolve()).toBeDisabled();

    await user.type(screen.getByLabelText(/Issue observed/), " ".repeat(12));
    expect(screen.getByRole("status")).toHaveTextContent("Enter 10 to 500 characters");
    await user.clear(screen.getByLabelText(/Issue observed/));
    await user.type(screen.getByLabelText(/Issue observed/), "  Panel cable burnt  ");
    expect(screen.getByRole("status")).toHaveTextContent("Enter 10 to 500 characters");

    await user.type(screen.getByLabelText(/Resolution provided/), "Replaced the cable");
    expect(screen.getByRole("status")).toHaveTextContent("Please upload a document");
    expect(resolve()).toBeDisabled();

    documentsDone = 1;
    uploading = true;
    rerender(dialog());
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(resolve()).toBeDisabled();

    uploading = false;
    rerender(dialog());
    expect(resolve()).toBeEnabled();
    await user.click(resolve());
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ resolve: { issueObserved: "Panel cable burnt", resolutionProvided: "Replaced the cable" } }),
    );
  });

  it("keeps what was entered when the submit fails", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    options({ reasons: [{ code: "CS_REOPEN_OPTION_ONE", label: "Not fixed", wantsComment: false }] });
    const dialog = (isSubmitting: boolean) => (
      <TicketActionDialog action="REOPEN" incident={incident} context={context} isSubmitting={isSubmitting} onClose={vi.fn()} onSubmit={onSubmit} />
    );
    const { rerender } = render(dialog(false));

    await user.click(screen.getByRole("combobox", { name: /Reason/ }));
    await user.click(screen.getByRole("option", { name: "Not fixed" }));
    await user.type(screen.getByLabelText(/Comments/), "Still not charging");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    // The page keeps the dialog open on an error: sending, then back to idle.
    rerender(dialog(true));
    rerender(dialog(false));

    expect(screen.getByLabelText(/Comments/)).toHaveValue("Still not charging");
    expect(screen.getByRole("combobox", { name: /Reason/ })).toHaveTextContent("Not fixed");
    expect(screen.getByRole("button", { name: "Submit" })).toBeEnabled();
  });

  it("asks the Tech PoC for a declining reason of at least 10 characters, with a Decline button", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const techPoc = { ...context, currentState: "RMS_DEVICE_PENDING_TECH_POC" };
    render(<TicketActionDialog action="DECLINE" incident={incident} context={techPoc} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />);

    expect(screen.getByRole("heading", { name: "Decline" })).toBeInTheDocument();
    expect(screen.getByText("At least 10 characters")).toBeInTheDocument();
    expect(screen.getByText("Supporting document")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Reason for declining/), "Too short");
    expect(screen.getByRole("status")).toHaveTextContent("Enter 10 to 500 characters");
    expect(screen.getByRole("button", { name: "Decline" })).toBeDisabled();

    await user.type(screen.getByLabelText(/Reason for declining/), " to send");
    await user.click(screen.getByRole("button", { name: "Decline" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ comments: "Too short to send", assigneeUuid: undefined }));
  });

  it("keeps a send-back's Submit off until the comment is 10 characters, then sends it", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const spoc = { ...context, currentState: "OUT_OF_SCOPE" };
    render(<TicketActionDialog action="OOS_SEND_BACK" incident={incident} context={spoc} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />);

    expect(screen.getByRole("heading", { name: "Not out of scope - send back to vendor" })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Comments/), "Too short");
    expect(screen.getByRole("status")).toHaveTextContent("Enter 10 to 500 characters");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();

    await user.type(screen.getByLabelText(/Comments/), " to send");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ comments: "Too short to send" }));
  });

  it("starts an updated quotation from the last costs, totals them, and waits for the quotation file", () => {
    const quoted = {
      ...incident,
      additionalDetail: { quotationRevisions: [{ action: "SUBMIT_UPDATED_QUOTATION", componentCost: 1200, transportCost: 300 }] },
    };
    const vendor = { ...context, currentState: "PENDING_UPDATED_QUOTATION" };
    render(<TicketActionDialog action="SUBMIT_UPDATED_QUOTATION" incident={quoted} context={vendor} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/Component cost/)).toHaveValue(1200);
    expect(screen.getByLabelText(/Transport cost/)).toHaveValue(300);
    expect(screen.getByLabelText(/Total cost/)).toHaveValue("1500");
    expect(screen.queryByLabelText(/Comments/)).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Upload the quotation");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  });

  it("leaves the vendor being moved away from out of the assignee list", () => {
    const spoc = { ...context, currentState: "OUT_OF_SCOPE", excludeAssigneeUuids: ["old-vendor"] };
    render(<TicketActionDialog action="ASSIGN_NEW_VENDOR" incident={incident} context={spoc} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);

    expect(useTicketActionOptions).toHaveBeenCalledWith(expect.objectContaining({ pickAssignee: true }), incident, ["VENDOR"], [
      "old-vendor",
    ]);
  });
});
