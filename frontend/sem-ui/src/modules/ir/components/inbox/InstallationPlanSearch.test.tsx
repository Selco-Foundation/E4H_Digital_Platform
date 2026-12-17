import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InstallationPlanSearch } from "./InstallationPlanSearch";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("InstallationPlanSearch", () => {
  it("searches the trimmed text once typing pauses for 500ms", () => {
    const onSearchChange = vi.fn();
    render(<InstallationPlanSearch search="" onSearchChange={onSearchChange} />);

    fireEvent.change(screen.getByLabelText("Search Installation Plan"), { target: { value: " INS-27 " } });
    act(() => {
      vi.advanceTimersByTime(499);
    });
    expect(onSearchChange).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onSearchChange).toHaveBeenCalledWith("INS-27");
  });

  it("searches at once on Enter", () => {
    const onSearchChange = vi.fn();
    render(<InstallationPlanSearch search="" onSearchChange={onSearchChange} />);
    const input = screen.getByLabelText("Search Installation Plan");

    fireEvent.change(input, { target: { value: "INS" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onSearchChange).toHaveBeenCalledWith("INS");
  });

  it("clears the box and the search with Clear Search", () => {
    const onSearchChange = vi.fn();
    render(<InstallationPlanSearch search="INS" onSearchChange={onSearchChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Clear Search" }));

    expect(screen.getByLabelText("Search Installation Plan")).toHaveValue("");
    expect(onSearchChange).toHaveBeenCalledWith("");
  });

  it("does not search again for the term the list already shows", () => {
    const onSearchChange = vi.fn();
    render(<InstallationPlanSearch search="INS" onSearchChange={onSearchChange} />);

    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(onSearchChange).not.toHaveBeenCalled();
  });
});
