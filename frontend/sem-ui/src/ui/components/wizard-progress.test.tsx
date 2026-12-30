import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WizardProgress } from "./wizard-progress";

describe("WizardProgress", () => {
  it("names the step and fills the bar by how far through it is", () => {
    render(<WizardProgress step={1} total={3} title="Project Details" />);

    expect(screen.getByText("Step 1 of 3 · Project Details")).toBeInTheDocument();
    expect(screen.getByText("33%")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "Step 1 of 3 · Project Details" });
    expect(bar).toHaveAttribute("aria-valuenow", "33");
    expect(bar.firstElementChild).toHaveStyle({ width: "33%" });
  });

  it("is full on the last step", () => {
    render(<WizardProgress step={3} total={3} title="Facility Data" />);

    expect(screen.getByText("100%")).toBeInTheDocument();
  });
});
