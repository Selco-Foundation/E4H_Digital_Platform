import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { ReviewFacility } from "../../types/activity-facility";
import { FacilityCardList } from "./FacilityCardList";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));

const facility = (id: string, overrides: Partial<ReviewFacility> = {}): ReviewFacility => ({
  id,
  facilityName: `PHC ${id}`,
  district: "D1",
  block: "B1",
  assignedTo: "Vendor A",
  status: "SUBMITTED_BY_SUPERVISOR",
  isRectificationSite: false,
  canAct: true,
  ...overrides,
});

const renderList = (props: Partial<Parameters<typeof FacilityCardList>[0]> = {}) => {
  const onToggleAll = vi.fn();
  const onToggleOne = vi.fn();
  render(
    <FacilityCardList
      planId="p1"
      facilities={[facility("af1"), facility("af2", { status: "APPROVED_BY_QC_SPOC" })]}
      selectedIds={[]}
      allSelected={false}
      onToggleAll={onToggleAll}
      onToggleOne={onToggleOne}
      {...props}
    />,
  );
  return { onToggleAll, onToggleOne };
};

describe("FacilityCardList", () => {
  it("shows one card per installation with the table's fields as labels and values", () => {
    renderList();

    const cards = screen.getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    const card = within(cards[0]);
    expect(card.getByRole("link", { name: "PHC af1" })).toHaveAttribute(
      "href",
      "/sem-ui/employee/ir/installation-plans/p1/activities/af1/review",
    );
    expect(card.getAllByRole("term").map((term) => term.textContent)).toEqual([
      "District:",
      "Block:",
      "Assigned To:",
      "Status:",
    ]);
    expect(card.getAllByRole("definition").slice(0, 3).map((value) => value.textContent)).toEqual([
      "D1",
      "B1",
      "Vendor A",
    ]);
  });

  it("gives only installations waiting for this reviewer a checkbox", async () => {
    const { onToggleOne } = renderList();
    const [first, second] = screen.getAllByRole("listitem");

    expect(within(second).queryByRole("checkbox")).not.toBeInTheDocument();
    await userEvent.click(within(first).getByRole("checkbox", { name: "PHC af1" }));
    expect(onToggleOne).toHaveBeenCalledWith("af1", true);
  });

  it("selects every match with Select all", async () => {
    const { onToggleAll } = renderList();

    await userEvent.click(screen.getByRole("checkbox", { name: "Select all" }));
    expect(onToggleAll).toHaveBeenCalledWith(true);
  });

  it("disables Select all when no installation on the page can be approved", () => {
    renderList({ facilities: [facility("af2", { status: "APPROVED_BY_QC_SPOC" })] });

    expect(screen.getByRole("checkbox", { name: "Select all" })).toBeDisabled();
  });

  it("shows every selectable card ticked when all are selected", () => {
    renderList({ allSelected: true });

    expect(screen.getByRole("checkbox", { name: "PHC af1" })).toBeChecked();
  });
});
