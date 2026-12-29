import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SubmittingOverlay } from "./submitting-overlay";

const leave = () => {
  const event = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(event);
  return event;
};

describe("SubmittingOverlay", () => {
  it("shows nothing and lets the page go when closed", () => {
    render(<SubmittingOverlay open={false} title="Submitting" description="Please wait" />);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(leave().defaultPrevented).toBe(false);
  });

  it("covers the screen and asks before a reload while open", () => {
    const { rerender } = render(<SubmittingOverlay open title="Submitting" description="Please wait" />);
    expect(screen.getByRole("alertdialog", { name: "Submitting" })).toBeInTheDocument();
    expect(screen.getByText("Please wait")).toBeInTheDocument();
    expect(leave().defaultPrevented).toBe(true);

    rerender(<SubmittingOverlay open={false} title="Submitting" description="Please wait" />);
    expect(leave().defaultPrevented).toBe(false);
  });
});
