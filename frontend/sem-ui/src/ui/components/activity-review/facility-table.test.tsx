import type { ReviewFacility } from "@/shared";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FacilityTable } from "./facility-table";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useNavigate: () => mockNavigate,
}));

const facility = (id: string, overrides: Partial<ReviewFacility> = {}): ReviewFacility => ({
  id,
  facilityName: `PHC ${id}`,
  status: "SUBMITTED_BY_SUPERVISOR",
  district: "D1",
  block: "B1",
  assignedTo: "Vendor A",
  isRectificationSite: false,
  canAct: true,
  ...overrides,
});

const isSelectable = (item: ReviewFacility) => item.status === "SUBMITTED_BY_SUPERVISOR" && item.canAct;
const rowPath = (item: ReviewFacility) => `/plans/a1/activities/${item.id}`;

function renderTable({
  allSelected = false,
  ...props
}: Partial<Parameters<typeof FacilityTable>[0]> & { allSelected?: boolean } = {}) {
  const onToggleAll = vi.fn();
  const onToggleOne = vi.fn();
  render(
    <FacilityTable
      facilities={[facility("af1"), facility("af2", { status: "APPROVED_BY_QC_SPOC" }), facility("af3", { canAct: false })]}
      rowPath={rowPath}
      selection={{ selectedIds: [], allSelected, isSelectable, onToggleAll, onToggleOne }}
      {...props}
    />,
  );
  return { onToggleAll, onToggleOne };
}

beforeEach(() => {
  mockNavigate.mockClear();
});

describe("FacilityTable", () => {
  it("shows the worklist columns and a row per installation", () => {
    renderTable();

    for (const header of ["Facility", "District", "Block", "Assigned To", "Status"]) {
      expect(screen.getByRole("columnheader", { name: header })).toBeInTheDocument();
    }
    const row = screen.getByRole("link", { name: "PHC af1" }).closest("tr")!;
    expect(within(row).getByText("D1")).toBeInTheDocument();
    expect(within(row).getByText("B1")).toBeInTheDocument();
    expect(within(row).getByText("Vendor A")).toBeInTheDocument();
    expect(within(row).getByText("SUBMITTED_BY_SUPERVISOR")).toBeInTheDocument();
  });

  it("gives a checkbox only to selectable rows", () => {
    renderTable();

    expect(screen.getByRole("checkbox", { name: "PHC af1" })).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "PHC af2" })).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "PHC af3" })).not.toBeInTheDocument();
  });

  it("reports ticks of a row and of the header", async () => {
    const user = userEvent.setup();
    const { onToggleAll, onToggleOne } = renderTable();

    await user.click(screen.getByRole("checkbox", { name: "PHC af1" }));
    expect(onToggleOne).toHaveBeenCalledWith("af1", true);
    expect(mockNavigate).not.toHaveBeenCalled();

    await user.click(screen.getByRole("checkbox", { name: "Select all" }));
    expect(onToggleAll).toHaveBeenCalledWith(true);
  });

  it("ticks every selectable row while all is selected", () => {
    renderTable({ allSelected: true });

    expect(screen.getByRole("checkbox", { name: "PHC af1" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Select all" })).toBeChecked();
  });

  it("disables the header checkbox when the page has nothing to approve", () => {
    renderTable({ facilities: [facility("af2", { status: "APPROVED_BY_QC_SPOC" })] });

    expect(screen.getByRole("checkbox", { name: "Select all" })).toBeDisabled();
  });

  it("marks rectification sites", () => {
    renderTable({ facilities: [facility("af1", { isRectificationSite: true })] });

    expect(screen.getByText("Rectification")).toBeInTheDocument();
  });

  it("opens the row's path from its link and from anywhere on the row", async () => {
    const user = userEvent.setup();
    renderTable();

    expect(screen.getByRole("link", { name: "PHC af1" })).toHaveAttribute("href", "/plans/a1/activities/af1");
    const row = screen.getByRole("link", { name: "PHC af1" }).closest("tr")!;
    await user.click(within(row).getByText("Vendor A"));
    expect(mockNavigate).toHaveBeenCalledWith({ to: "/plans/a1/activities/af1" });
  });

  it("has no checkboxes without a selection", () => {
    renderTable({ selection: undefined });

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getAllByRole("columnheader")).toHaveLength(5);
  });

  it("adds the activity type after the facility when asked", () => {
    renderTable({ showActivityType: true, facilities: [facility("af1", { activityType: "Installation" })] });

    const headers = screen.getAllByRole("columnheader").map((header) => header.textContent);
    expect(headers.slice(1, 3)).toEqual(["Facility", "Activity Type"]);
    expect(screen.getByText("Installation")).toBeInTheDocument();
  });
});
