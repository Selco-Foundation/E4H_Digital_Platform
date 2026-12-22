import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FilterPanel } from "./filter-panel";
import { Popover, PopoverTrigger } from "./ui/popover";

function renderPanel(props: Partial<Parameters<typeof FilterPanel>[0]> = {}) {
  const handlers = { onActiveChange: vi.fn(), onQueryChange: vi.fn(), onToggle: vi.fn() };
  render(
    <Popover open>
      <PopoverTrigger>Filters</PopoverTrigger>
      <FilterPanel
        label="Filters"
        categories={[
          { key: "district", label: "District", selectedCount: 2 },
          { key: "status", label: "Status" },
        ]}
        activeKey="district"
        query=""
        searchPlaceholder="Search"
        searchLabel="Search District"
        options={[
          { value: "d1", label: "District One" },
          { value: "d2", label: "District Two" },
        ]}
        selected={["d1"]}
        emptyText="No options found"
        {...handlers}
        {...props}
      />
    </Popover>,
  );
  return handlers;
}

describe("FilterPanel", () => {
  it("marks the active category and counts the ticked options of each", () => {
    renderPanel();

    expect(screen.getByRole("button", { name: "District (2)" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: "Status" })).not.toHaveAttribute("aria-current");
  });

  it("switches category", async () => {
    const user = userEvent.setup();
    const { onActiveChange } = renderPanel();

    await user.click(screen.getByRole("button", { name: "Status" }));

    expect(onActiveChange).toHaveBeenCalledWith("status");
  });

  it("ticks and unticks options", async () => {
    const user = userEvent.setup();
    const { onToggle } = renderPanel();

    expect(screen.getByRole("checkbox", { name: "District One" })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "District Two" }));

    expect(onToggle).toHaveBeenCalledWith("d2", true);
  });

  it("hands the typed search back", async () => {
    const user = userEvent.setup();
    const { onQueryChange } = renderPanel();

    await user.type(screen.getByLabelText("Search District"), "o");

    expect(onQueryChange).toHaveBeenCalledWith("o");
  });

  it("disables the options of a locked category", () => {
    renderPanel({ locked: true });

    expect(screen.getByRole("checkbox", { name: "District One" })).toBeDisabled();
  });

  it("uses radios for a one-pick category, and clears the picked one when clicked again", async () => {
    const user = userEvent.setup();
    const { onToggle } = renderPanel({ single: true });

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "District Two" }));
    expect(onToggle).toHaveBeenCalledWith("d2", true);

    await user.click(screen.getByRole("radio", { name: "District One" }));
    expect(onToggle).toHaveBeenCalledWith("d1", false);
  });

  it("shows the empty text when there are no options", () => {
    renderPanel({ options: [] });

    expect(screen.getByText("No options found")).toBeInTheDocument();
  });
});
