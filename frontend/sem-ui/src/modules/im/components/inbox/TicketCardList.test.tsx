import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { InboxRow } from "../../types/inbox";
import { TicketCardList } from "./TicketCardList";
import type { TicketColumn } from "./ticket-columns";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

const row = (incidentId: string, status: string, potentialDuplicate: boolean) =>
  ({ incidentId, tenantId: "ka", status, sla: "1", potentialDuplicate }) as unknown as InboxRow;

const columns: TicketColumn[] = [
  { key: "type", width: "21%", header: "Component", render: () => "Battery", text: () => "Battery" },
  {
    key: "status",
    width: "33%",
    header: "Current Status",
    cardLines: 2,
    render: (r) => r.status,
    text: (r) => r.status,
  },
];

describe("TicketCardList", () => {
  it("gives every card the same lines, whether the status is long or the ticket is a duplicate", () => {
    const long = "Out of warranty - Pending vendor action with a much longer description";
    render(
      <TicketCardList
        rows={[row("KA-1", long, true), row("KA-2", "Resolved", false)]}
        columns={columns}
        detailsPath={(r) => `/details/${r.incidentId}`}
      />,
    );

    const [first, second] = screen.getAllByRole("link");
    for (const card of [first, second]) {
      expect(card.firstElementChild).toHaveClass("h-[21px]");
      expect(card.querySelector("[title='Battery']")).toHaveClass("h-5");
    }
    // The status wraps beside its label and is cut after two lines.
    const status = screen.getByTitle(long);
    expect(status).toHaveClass("line-clamp-2", "h-9");
    expect(status.querySelector("dt")).toHaveClass("inline");
    expect(screen.getByTitle("Resolved")).toHaveClass("line-clamp-2", "h-9");
    // The duplicate tag shares the ticket number's line.
    expect(screen.getByText("Potential duplicate").previousElementSibling).toHaveTextContent("KA-1");
  });
});
