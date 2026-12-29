import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FilterBar } from "./filter-bar";

function renderBar(props: Partial<Parameters<typeof FilterBar>[0]> = {}) {
  const handlers = { onSearchChange: vi.fn(), onClear: vi.fn() };
  render(
    <FilterBar searchLabel="Find" searchPlaceholder="Find" search="" debounceMs={20} hasFilter={false} {...handlers} {...props}>
      <span>filters</span>
    </FilterBar>,
  );
  return handlers;
}

describe("FilterBar", () => {
  it("searches once typing pauses", async () => {
    const { onSearchChange } = renderBar();
    await userEvent.type(screen.getByRole("searchbox"), "sun ");
    await waitFor(() => expect(onSearchChange).toHaveBeenLastCalledWith("sun"));
  });

  it("searches at once on Enter only when asked to", async () => {
    const { onSearchChange } = renderBar({ debounceMs: 60_000, searchOnEnter: true });
    await userEvent.type(screen.getByRole("searchbox"), "sun{Enter}");
    expect(onSearchChange).toHaveBeenCalledExactlyOnceWith("sun");
  });

  it("can be cleared while a filter is set", async () => {
    const { onClear } = renderBar({ hasFilter: true });
    await userEvent.click(screen.getByRole("button", { name: "clear all filters" }));
    expect(onClear).toHaveBeenCalledOnce();
  });
});
