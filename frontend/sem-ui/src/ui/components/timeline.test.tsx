import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Timeline } from "./timeline";

const steps = [
  { id: "2", title: "Approved", date: "02/01/2026", note: "Fine" },
  { id: "1", title: "Submitted", date: "01/01/2026", note: "First" },
];

describe("Timeline", () => {
  it("shows the newest step's details, then those of the step picked", async () => {
    render(<Timeline steps={steps} renderDetails={(step) => <p>{step.note}</p>} />);
    expect(within(screen.getByRole("region", { name: "Approved" })).getByText("Fine")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Submitted/ }));
    expect(within(screen.getByRole("region", { name: "Submitted" })).getByText("First")).toBeInTheDocument();
  });

  it("is nothing without steps", () => {
    const { container } = render(<Timeline steps={[]} renderDetails={() => null} />);
    expect(container).toBeEmptyDOMElement();
  });
});
