import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { InboxRow } from "../../types/inbox";
import { TicketTable } from "./TicketTable";
import type { TicketColumn } from "./ticket-columns";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => vi.fn(),
}));

const row = (incidentId: string, potentialDuplicate: boolean) =>
  ({ incidentId, tenantId: "ka", status: "PENDINGFORASSIGNMENT", sla: "1", potentialDuplicate }) as unknown as InboxRow;

const columns: TicketColumn[] = [
  { key: "status", width: "33%", header: "Current Status", render: (r) => r.status, text: (r) => r.status },
];

describe("TicketTable", () => {
  it("gives every row one height and puts the duplicate tag under the ticket number", () => {
    render(
      <TicketTable
        rows={[row("KA-1", true), row("KA-2", false)]}
        columns={columns}
        detailsPath={(r) => `/details/${r.incidentId}`}
      />,
    );

    const [, tagged, plain] = screen.getAllByRole("row");
    expect(tagged.className).toContain("h-16");
    expect(plain.className).toContain("h-16");
    const tag = screen.getByText("Potential duplicate");
    expect(tag.previousElementSibling).toHaveTextContent("KA-1");
    expect(screen.getAllByTitle("PENDINGFORASSIGNMENT")).toHaveLength(2);
  });

  it("centers the data of a centered column only", () => {
    render(
      <TicketTable
        rows={[row("KA-1", false)]}
        columns={[...columns, { key: "sla", width: "22%", header: "Days Pending", center: true, render: (r) => r.sla }]}
        detailsPath={(r) => `/details/${r.incidentId}`}
      />,
    );

    expect(screen.getByText("1")).toHaveClass("text-center");
    expect(screen.getByText("PENDINGFORASSIGNMENT")).not.toHaveClass("text-center");
  });
});
