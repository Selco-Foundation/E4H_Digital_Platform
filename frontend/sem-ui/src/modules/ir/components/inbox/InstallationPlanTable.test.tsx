import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { InstallationPlan } from "../../types/installation-plan";
import { InstallationPlanTable } from "./InstallationPlanTable";

const mockNavigate = vi.fn(() => Promise.resolve());

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => mockNavigate,
}));

const plan = (id: string, overrides: Partial<InstallationPlan> = {}): InstallationPlan => ({
  id,
  name: `Plan ${id}`,
  activityType: "Installation",
  facilitiesCount: 4,
  startDate: "11/30/2026",
  endDate: "02/25/2027",
  completionRate: 25,
  pendingReviewCount: 2,
  statusCounts: {},
  ...overrides,
});

describe("InstallationPlanTable", () => {
  it("shows every column of a plan", () => {
    render(<InstallationPlanTable plans={[plan("a1")]} />);

    const headers = screen.getAllByRole("columnheader").map((cell) => cell.textContent);
    expect(headers).toEqual([
      "Installation Plan",
      "Activity Type",
      "Facilities",
      "Start Date",
      "End Date",
      "Pending Review",
      "Completion",
    ]);
    const cells = screen.getAllByRole("cell").map((cell) => cell.textContent);
    expect(cells).toEqual(["Plan a1", "Installation", "4", "11/30/2026", "02/25/2027", "2", "25%"]);
  });

  it("links the plan name to its facility worklist and tints every other row from the first", () => {
    render(<InstallationPlanTable plans={[plan("a1"), plan("a2")]} />);

    expect(screen.getByRole("link", { name: "Plan a1" })).toHaveAttribute(
      "href",
      "/sem-ui/employee/ir/installation-plans/a1/activities",
    );
    const [, first, second] = screen.getAllByRole("row");
    expect(first.className).toContain("bg-primary-50");
    expect(second.className).not.toContain("bg-primary-50");
    expect(first.className).toContain("h-10");
  });

  it("opens the worklist when a row is clicked", async () => {
    render(<InstallationPlanTable plans={[plan("a1")]} />);

    await userEvent.click(screen.getByText("11/30/2026"));

    expect(mockNavigate).toHaveBeenCalledWith({ to: "/sem-ui/employee/ir/installation-plans/a1/activities" });
  });

  it("shows a dash for a plan without an activity type", () => {
    render(<InstallationPlanTable plans={[plan("a1", { activityType: undefined })]} />);

    expect(screen.getAllByRole("cell")[1]).toHaveTextContent("-");
  });
});
