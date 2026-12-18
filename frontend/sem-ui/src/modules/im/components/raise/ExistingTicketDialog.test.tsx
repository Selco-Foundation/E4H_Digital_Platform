import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ExistingTicketDialog } from "./ExistingTicketDialog";

describe("ExistingTicketDialog", () => {
  it("stays closed when there is no existing ticket", () => {
    render(<ExistingTicketDialog tickets={[]} onContinue={vi.fn()} onLeave={vi.fn()} />);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("names the existing tickets as plain text and lets the user continue or leave", async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn();
    const onLeave = vi.fn();
    render(
      <ExistingTicketDialog
        tickets={[
          { ticketId: "KA-1", ticketTenantId: "ka" },
          { ticketId: "KA-2", ticketTenantId: "ka" },
        ]}
        onContinue={onContinue}
        onLeave={onLeave}
      />,
    );

    expect(screen.getByRole("heading", { name: "Attention" })).toBeInTheDocument();
    expect(screen.getByText("Ticket No. KA-1, KA-2 already exists")).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    expect(screen.getByText("Would you still like to proceed with creating a new ticket?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Yes" }));
    expect(onContinue).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "No" }));
    expect(onLeave).toHaveBeenCalled();
  });

  it("only lets the user go back when the ticket cannot be raised anyway", async () => {
    const user = userEvent.setup();
    const onLeave = vi.fn();
    render(<ExistingTicketDialog tickets={[{ ticketId: "KA-1", ticketTenantId: "ka" }]} onLeave={onLeave} />);

    expect(screen.getByText("A new ticket for this component can be raised once the open one is closed.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Yes" })).not.toBeInTheDocument();
    expect(screen.queryByText("Would you still like to proceed with creating a new ticket?")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Back to tickets" }));
    expect(onLeave).toHaveBeenCalled();
  });
});
