import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TicketSubmittedDialog } from "./TicketSubmittedDialog";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

describe("TicketSubmittedDialog", () => {
  it("stays closed until there is a ticket number", () => {
    render(<TicketSubmittedDialog />);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("shows the new ticket number and a way home", () => {
    render(<TicketSubmittedDialog ticketId="KA-9" />);

    expect(screen.getByRole("heading", { name: "Ticket Submitted" })).toBeInTheDocument();
    expect(screen.getByText("Ticket No. KA-9")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to home" })).toBeInTheDocument();
  });
});
