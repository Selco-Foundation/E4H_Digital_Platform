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
    expect(screen.getByLabelText(/Total cost of solution/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Comments/)).not.toBeInTheDocument();
    expect(screen.getByText("Quotation Document")).toBeInTheDocument();
    expect(screen.getByText("Tap to upload files")).toBeInTheDocument();
    expect(screen.queryByText("Upload Videos")).not.toBeInTheDocument();

    expect(screen.getByRole("status")).toHaveTextContent("Enter the issue observed");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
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

  it("asks for spare part photos as images", () => {
    render(<TicketActionDialog action="SPARE_PART_NEEDED" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Spare Part Needed" })).toBeInTheDocument();
    expect(screen.getByText("Upload Images")).toBeInTheDocument();
    expect(screen.getByText("Tap to upload images")).toBeInTheDocument();
  });

  it("starts a revised quotation from the last answers", () => {
    const withAnswers = { ...incident, additionalDetail: { oowResponses: [{ oowIssue: "Burnt cells" }] } };
    render(<TicketActionDialog action="SUBMIT" incident={withAnswers} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(screen.getByLabelText(/Issue observed/)).toHaveValue("Burnt cells");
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
});
