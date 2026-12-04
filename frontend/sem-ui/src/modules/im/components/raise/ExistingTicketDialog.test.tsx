import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ExistingTicketDialog } from "./ExistingTicketDialog";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

describe("ExistingTicketDialog", () => {
  it("stays closed when there is no existing ticket", () => {
    render(<ExistingTicketDialog tickets={[]} onContinue={vi.fn()} onLeave={vi.fn()} />);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("links the existing tickets and lets the user continue or leave", async () => {
    const user = userEvent.setup();
    const onContinue = vi.fn();
    const onLeave = vi.fn();
    render(
      <ExistingTicketDialog
        tickets={[{ ticketId: "KA-1", ticketTenantId: "ka" }]}
        onContinue={onContinue}
        onLeave={onLeave}
      />,
    );

    expect(screen.getByRole("link", { name: "KA-1" })).toHaveAttribute(
      "href",
      "/livelihood-ui/employee/im/complaint/details/KA-1/ka",
    );
    await user.click(screen.getByRole("button", { name: "Yes" }));
    expect(onContinue).toHaveBeenCalled();
  });
});
