import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { InstallationPlan } from "../../types/installation-plan";
import { InstallationPlanCardList } from "./InstallationPlanCardList";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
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

describe("InstallationPlanCardList", () => {
  it("shows one card per plan with every table field as a label and value", () => {
    render(<InstallationPlanCardList plans={[plan("a1"), plan("a2")]} />);

    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(2);

    const card = within(cards[0]);
    expect(card.getByText("Plan a1")).toBeInTheDocument();
    const labels = card.getAllByRole("term").map((term) => term.textContent);
    expect(labels).toEqual([
      "Activity Type:",
      "Facilities:",
      "Start Date:",
      "End Date:",
      "Pending Review:",
      "Completion:",
    ]);
    const values = card.getAllByRole("definition").map((value) => value.textContent);
    expect(values).toEqual(["Installation", "4", "11/30/2026", "02/25/2027", "2", "25%"]);
  });

  it("makes the whole card a link to the plan's facility worklist", () => {
    render(<InstallationPlanCardList plans={[plan("a1")]} />);

    expect(screen.getByRole("link")).toHaveAttribute("href", "/sem-ui/employee/ir/installation-plans/a1/activities");
  });

  it("shows a dash for a plan without an activity type", () => {
    render(<InstallationPlanCardList plans={[plan("a1", { activityType: undefined })]} />);

    expect(screen.getAllByRole("definition")[0]).toHaveTextContent("-");
  });
});
