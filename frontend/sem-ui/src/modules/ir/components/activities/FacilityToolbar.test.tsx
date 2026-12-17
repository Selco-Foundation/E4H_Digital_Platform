import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FacilityToolbar } from "./FacilityToolbar";

function renderToolbar(props: Partial<Parameters<typeof FacilityToolbar>[0]> = {}) {
  const handlers = { onSearchChange: vi.fn(), onApprove: vi.fn(), onClearAll: vi.fn() };
  render(
    <FacilityToolbar
      filters={<button type="button">Filters</button>}
      search=""
      selectedCount={0}
      allSelected={false}
      isApproving={false}
      canClear={false}
      {...handlers}
      {...props}
    />,
  );
  return handlers;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("FacilityToolbar", () => {
  it("disables Approve Selected until something is ticked", () => {
    renderToolbar();

    expect(screen.getByRole("button", { name: "Approve Selected" })).toBeDisabled();
  });

  it("shows the ticked count, or All for the header checkbox", async () => {
    const user = userEvent.setup();
    const { onApprove } = renderToolbar({ selectedCount: 3 });

    await user.click(screen.getByRole("button", { name: "Approve Selected (3)" }));
    expect(onApprove).toHaveBeenCalled();
  });

  it("shows All when the header checkbox is ticked", () => {
    renderToolbar({ allSelected: true });

    expect(screen.getByRole("button", { name: "Approve Selected (All)" })).toBeEnabled();
  });

  it("searches once typing settles", () => {
    vi.useFakeTimers();
    const { onSearchChange } = renderToolbar();

    fireEvent.change(screen.getByLabelText("Search Facilities"), { target: { value: " PHC " } });
    expect(onSearchChange).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(onSearchChange).toHaveBeenCalledWith("PHC");
  });

  it("searches at once on Enter", () => {
    const { onSearchChange } = renderToolbar();
    const input = screen.getByLabelText("Search Facilities");

    fireEvent.change(input, { target: { value: "CHC" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onSearchChange).toHaveBeenCalledWith("CHC");
  });

  it("clears the filters only when there are some", async () => {
    const user = userEvent.setup();
    const { onClearAll } = renderToolbar({ canClear: true });

    await user.click(screen.getByRole("button", { name: "clear all filters" }));
    expect(onClearAll).toHaveBeenCalled();
  });
});
