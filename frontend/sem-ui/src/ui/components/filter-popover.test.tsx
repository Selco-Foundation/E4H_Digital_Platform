import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FilterPopover } from "./filter-popover";

const categories = [
  { key: "state", label: "State", options: [{ value: "S1", label: "Assam" }, { value: "S2", label: "Goa" }], selected: ["S1"] },
  { key: "district", label: "District", options: [], selected: [] },
];

async function openPopover() {
  const onChange = vi.fn();
  render(<FilterPopover categories={categories} onChange={onChange} appliedCount={1} canClear onClearAll={vi.fn()} />);
  await userEvent.click(screen.getByRole("button", { name: "Filter (1)" }));
  return { popover: within(await screen.findByRole("dialog")), onChange };
}

describe("FilterPopover", () => {
  it("shows the number of filters set on both buttons, with no tint", () => {
    render(<FilterPopover categories={categories} onChange={vi.fn()} appliedCount={2} canClear onClearAll={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Filter (2)" }).innerHTML).not.toContain("bg-primary-50");
    const phone = screen.getByRole("button", { name: "Filter" });
    expect(phone).toHaveTextContent("2");
    expect(phone.innerHTML).not.toContain("bg-primary-50");
  });

  it("applies each tick at once, on top of what is picked", async () => {
    const { popover, onChange } = await openPopover();
    await userEvent.click(popover.getByRole("checkbox", { name: "Goa" }));
    expect(onChange).toHaveBeenCalledWith("state", ["S1", "S2"]);
    await userEvent.click(popover.getByRole("checkbox", { name: "Assam" }));
    expect(onChange).toHaveBeenLastCalledWith("state", []);
  });

  it("searches the options and says when a category has none", async () => {
    const { popover } = await openPopover();
    await userEvent.type(popover.getByRole("searchbox"), "go");
    expect(popover.queryByText("Assam")).not.toBeInTheDocument();
    await userEvent.click(popover.getByRole("button", { name: "District" }));
    expect(popover.getByText("No options found")).toBeInTheDocument();
  });
});
