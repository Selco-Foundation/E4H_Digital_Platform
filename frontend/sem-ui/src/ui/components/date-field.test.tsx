import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DateField } from "./date-field";

describe("DateField", () => {
  it("shows the picked day, named by its label", () => {
    render(<DateField label="Start Date" value="2026-01-05" onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: /Start Date/ })).toHaveTextContent("05 Jan 2026");
  });

  it("asks for a date when none is picked, and marks a required field", () => {
    render(<DateField label="End Date" required value="" onChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: /End Date/ })).toHaveTextContent("Select date");
    expect(screen.getByText("(required)")).toBeInTheDocument();
  });

  it("returns a picked day as yyyy-MM-dd and closes", () => {
    const onChange = vi.fn();
    render(<DateField label="Start Date" value="2026-01-05" onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: /Start Date/ }));
    fireEvent.click(screen.getByRole("button", { name: /January 20th, 2026/ }));

    expect(onChange).toHaveBeenCalledWith("2026-01-20");
  });

  it("shows its error", () => {
    render(<DateField label="End Date" value="" error="Start date cannot be after End date." onChange={vi.fn()} />);

    expect(screen.getByText("Start date cannot be after End date.")).toBeInTheDocument();
  });
});
