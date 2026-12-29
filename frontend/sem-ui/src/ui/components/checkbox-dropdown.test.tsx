import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CheckboxDropdown } from "./checkbox-dropdown";

const OPTIONS = [
  { value: "OOW", label: "Out of warranty" },
  { value: "RESOLVED", label: "Resolved" },
];

describe("CheckboxDropdown", () => {
  it("shows just the label until something is picked, then a count", () => {
    const { rerender } = render(
      <CheckboxDropdown label="Status" options={OPTIONS} selected={[]} onChange={vi.fn()} />,
    );
    expect(screen.getByRole("button", { name: "Status" })).toBeInTheDocument();

    rerender(<CheckboxDropdown label="Status" options={OPTIONS} selected={["OOW"]} onChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Status (1)" })).toBeInTheDocument();
  });

  it("adds a ticked option and removes an unticked one", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<CheckboxDropdown label="Status" options={OPTIONS} selected={["OOW"]} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Status (1)" }));
    await user.click(screen.getByText("Resolved"));
    expect(onChange).toHaveBeenLastCalledWith(["OOW", "RESOLVED"]);

    await user.click(screen.getByText("Out of warranty"));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("replaces the pick when single, and clears it when picked again", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<CheckboxDropdown label="Status" options={OPTIONS} selected={["OOW"]} onChange={onChange} single />);

    await user.click(screen.getByRole("button", { name: "Status (1)" }));
    await user.click(screen.getByRole("radio", { name: "Resolved" }));
    expect(onChange).toHaveBeenLastCalledWith(["RESOLVED"]);

    await user.click(screen.getByRole("radio", { name: "Out of warranty" }));
    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it("shows the empty text when there are no options", async () => {
    const user = userEvent.setup();
    render(
      <CheckboxDropdown label="Status" options={[]} selected={[]} onChange={vi.fn()} emptyText="Nothing here" />,
    );

    await user.click(screen.getByRole("button", { name: "Status" }));
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
  });
});
