import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../hooks/use-ticket-action-options", () => ({ useTicketActionOptions: vi.fn() }));

import { useTicketActionOptions } from "../../hooks/use-ticket-action-options";
import type { Incident } from "../../types/incident-details";
import { TicketActionDialog, type ActionContext } from "./TicketActionDialog";

const incident: Incident = {
  tenantId: "ka",
  incidentId: "KA-1",
  applicationStatus: "RESOLVED",
  incidentType: "Battery",
  incidentSubType: "Burnt",
};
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
});

describe("TicketActionDialog", () => {
  it("reopens with a reason and a comment, both required", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    options({ reasons: [{ code: "CS_REOPEN_OPTION_ONE", label: "Not fixed", wantsComment: false }] });
    render(<TicketActionDialog action="REOPEN" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={onSubmit} />);

    expect(screen.getByRole("heading", { name: "Reopen" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please select a reason");
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole("combobox", { name: /Reason/ }));
    await user.click(screen.getByRole("option", { name: "Not fixed" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter comments");
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Comments/), "Still not charging");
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

    await user.click(screen.getByRole("combobox", { name: /Employee name/ }));
    await user.click(screen.getByRole("option", { name: "vendor1" }));
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ assigneeUuid: "v1" }));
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

  it("asks for the out of warranty answers and a quotation instead of a comment", async () => {
    const user = userEvent.setup();
    render(<TicketActionDialog action="OUT_OF_WARRANTY" incident={incident} context={context} isSubmitting={false} onClose={vi.fn()} onSubmit={vi.fn()} />);

    expect(screen.getByLabelText(/Issue observed/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Total cost of solution/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Comments/)).not.toBeInTheDocument();
    expect(screen.getByText("Quotation Document")).toBeInTheDocument();
    expect(screen.getByText("Tap to upload files")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter the issue observed");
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
});
