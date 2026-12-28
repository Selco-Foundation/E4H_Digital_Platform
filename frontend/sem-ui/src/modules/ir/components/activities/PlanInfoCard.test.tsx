import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PlanInfoCard } from "./PlanInfoCard";

describe("PlanInfoCard", () => {
  it("shows the plan's dates, assignment counts and completion", () => {
    render(
      <PlanInfoCard
        plan={{
          id: "a1",
          name: "Plan",
          facilitiesCount: 9,
          startDate: "11/30/2026",
          endDate: "02/25/2027",
          completionRate: 40,
          pendingReviewCount: 2,
          statusCounts: { SCHEDULED: 3, SUBMITTED_BY_SUPERVISOR: 2, APPROVED_BY_QC_SPOC: 4 },
        }}
      />,
    );

    expect(screen.getByText("11/30/2026")).toBeInTheDocument();
    expect(screen.getByText("02/25/2027")).toBeInTheDocument();
    expect(screen.getByText("Unassigned Facilities").nextSibling).toHaveTextContent("3");
    expect(screen.getByText("Assigned Facilities").nextSibling).toHaveTextContent("6");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "40");
    expect(screen.getByText("40%")).toBeInTheDocument();
  });

  it("shows dashes until the plan loads", () => {
    render(<PlanInfoCard plan={undefined} />);

    expect(screen.getAllByText("-")).toHaveLength(4);
    expect(screen.getByText("0%")).toBeInTheDocument();
  });

  it("puts its action beside the card's title", () => {
    render(<PlanInfoCard plan={undefined} action={<button type="button">Download Reports</button>} />);

    const header = screen.getByRole("heading", { name: "Installation Plan Details" }).parentElement!;
    expect(header).toContainElement(screen.getByRole("button", { name: "Download Reports" }));
  });
});
