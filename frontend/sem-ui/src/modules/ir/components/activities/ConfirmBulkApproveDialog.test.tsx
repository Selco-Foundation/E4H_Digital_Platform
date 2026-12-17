import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConfirmBulkApproveDialog } from "./ConfirmBulkApproveDialog";

function renderDialog(props: Partial<Parameters<typeof ConfirmBulkApproveDialog>[0]> = {}) {
  const handlers = { onCancel: vi.fn(), onConfirm: vi.fn() };
  render(<ConfirmBulkApproveDialog open count={3} allSelected={false} isSubmitting={false} {...handlers} {...props} />);
  return handlers;
}

describe("ConfirmBulkApproveDialog", () => {
  it("names how many installations will be approved", () => {
    renderDialog();

    expect(screen.getByText("This will approve the 3 selected installations. This can't be undone.")).toBeInTheDocument();
  });

  it("warns that all means every page", () => {
    renderDialog({ allSelected: true });

    expect(screen.getByText(/on every page/)).toBeInTheDocument();
  });

  it("confirms or cancels", async () => {
    const user = userEvent.setup();
    const { onConfirm, onCancel } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Approve" }));
    expect(onConfirm).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
  });

  it("can't be confirmed twice while approving", () => {
    renderDialog({ isSubmitting: true });

    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
  });
});
