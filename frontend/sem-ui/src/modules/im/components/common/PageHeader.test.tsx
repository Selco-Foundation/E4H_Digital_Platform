import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PageHeader } from "./PageHeader";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

describe("PageHeader", () => {
  it("renders the title, a linked trail and the current page", () => {
    render(
      <PageHeader
        title="All Tickets"
        breadcrumbs={[{ label: "Home", to: "/home" }, { label: "View all tickets" }]}
      />,
    );

    expect(screen.getByRole("heading", { name: "All Tickets" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute("href", "/home");
    expect(screen.getByText("View all tickets")).toHaveAttribute("aria-current", "page");
  });

  it("renders the actions", () => {
    render(<PageHeader title="All Tickets" actions={<button type="button">Raise Ticket</button>} />);
    expect(screen.getByRole("button", { name: "Raise Ticket" })).toBeInTheDocument();
  });

  it("leaves out the trail when there is none", () => {
    render(<PageHeader title="All Tickets" />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
