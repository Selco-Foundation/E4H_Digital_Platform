import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FacilityFilterPopover, type FacilityFilters } from "./facility-filter-popover";

const noFilters: FacilityFilters = { district: [], block: [], status: [] };

function renderPopover(filters: FacilityFilters = noFilters, blockOptions = [{ code: "B1", label: "Block One" }]) {
  const onChange = vi.fn();
  render(
    <FacilityFilterPopover
      districtOptions={[
        { code: "D1", label: "District One" },
        { code: "D2", label: "District Two" },
      ]}
      blockOptions={blockOptions}
      statusOptions={[{ code: "SCHEDULED", label: "Scheduled" }]}
      filters={filters}
      onChange={onChange}
    />,
  );
  return { onChange };
}

describe("FacilityFilterPopover", () => {
  it("opens on District and ticks a district", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("checkbox", { name: "District Two" }));

    expect(onChange).toHaveBeenCalledWith("district", ["D2"]);
  });

  it("unticks a picked option", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPopover({ ...noFilters, district: ["D1", "D2"] });

    await user.click(screen.getByRole("button", { name: "Filters (1)" }));
    await user.click(screen.getByRole("checkbox", { name: "District One" }));

    expect(onChange).toHaveBeenCalledWith("district", ["D2"]);
  });

  it("asks for a district before listing blocks", async () => {
    const user = userEvent.setup();
    renderPopover(noFilters, []);

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("button", { name: "Block" }));

    expect(screen.getByText("Select a district first")).toBeInTheDocument();
  });

  it("filters a category's options by the search", async () => {
    const user = userEvent.setup();
    renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.type(screen.getByLabelText("Search District"), "two");

    expect(screen.queryByRole("checkbox", { name: "District One" })).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "District Two" })).toBeInTheDocument();
  });

  it("ticks a status", async () => {
    const user = userEvent.setup();
    const { onChange } = renderPopover();

    await user.click(screen.getByRole("button", { name: "Filters" }));
    await user.click(screen.getByRole("button", { name: "Status" }));
    await user.click(screen.getByRole("checkbox", { name: "Scheduled" }));

    expect(onChange).toHaveBeenCalledWith("status", ["SCHEDULED"]);
  });
});
