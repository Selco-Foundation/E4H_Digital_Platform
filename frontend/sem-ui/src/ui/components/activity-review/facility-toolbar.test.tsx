import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FacilityToolbar } from "./facility-toolbar";

function renderToolbar(props: Partial<Parameters<typeof FacilityToolbar>[0]> = {}) {
  const handlers = { onSearchChange: vi.fn(), onClearAll: vi.fn() };
  render(
    <FacilityToolbar
      filters={<button type="button">Filters</button>}
      search=""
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

  it("keeps clear all filters disabled with no filters set", () => {
    renderToolbar();

    expect(screen.getByRole("button", { name: "clear all filters" })).toBeDisabled();
  });

  it("puts the search before the filters", () => {
    renderToolbar();

    const search = screen.getByLabelText("Search Facilities");
    const filters = screen.getByRole("button", { name: "Filters" });
    expect(search.compareDocumentPosition(filters) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
