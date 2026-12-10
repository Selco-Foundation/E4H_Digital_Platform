import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { StatusFilterSheet } from "./StatusFilterSheet";

const options = [
  { value: "OUT_OF_WARRANTY", label: "Out of warranty" },
  { value: "RESOLVED", label: "Resolved" },
];

describe("StatusFilterSheet", () => {
  it("applies the ticked statuses only on Apply filters", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StatusFilterSheet options={options} selected={["RESOLVED"]} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Filter by Status" }));
    expect(screen.getByRole("checkbox", { name: "Resolved" })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: "Out of warranty" }));
    expect(onChange).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Apply filters" }));
    expect(onChange).toHaveBeenCalledWith(["RESOLVED", "OUT_OF_WARRANTY"]);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens at the design's fixed size, with one-line rows and the page blurred behind", async () => {
    const user = userEvent.setup();
    const long = { value: "X", label: "Spare Part Change - Pending with Vendor for Resolution (1)" };
    render(<StatusFilterSheet options={[...options, long]} selected={[]} onChange={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Filter by Status" }));

    expect(screen.getByRole("dialog")).toHaveClass("h-[258px]", "rounded-t-[20px]", "border-0");
    expect(screen.getByTitle(long.label)).toHaveClass("h-[33px]");
    expect(screen.getByText(long.label)).toHaveClass("truncate");
    expect(document.querySelector(".backdrop-blur-\\[2px\\]")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply filters" })).toHaveClass("h-8");
  });

  it("clears every status", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StatusFilterSheet options={options} selected={["RESOLVED"]} onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Filter by Status" }));
    await user.click(screen.getByRole("button", { name: "Clear" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
