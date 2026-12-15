import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WizardProgress } from "./WizardProgress";

describe("WizardProgress", () => {
  it("names the step and fills the bar to match", () => {
    render(<WizardProgress step={2} total={4} title="Review Observations" />);

    expect(screen.getByText("Step 2 of 4 · Review Observations")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  });

  it("turns the bar green on the last step", () => {
    render(<WizardProgress step={4} total={4} title="Preview & Submit" />);
    expect(screen.getByRole("progressbar").firstElementChild).toHaveClass("bg-success-100");
  });
});
