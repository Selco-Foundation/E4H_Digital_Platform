import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { UnderlineTabs } from "./underline-tabs";

const TABS = [
  { value: "ME", label: "Assigned to me" },
  { value: "ALL", label: "All" },
] as const;

describe("UnderlineTabs", () => {
  it("marks the current tab selected and reports a switch", async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<UnderlineTabs tabs={TABS} value="ALL" onValueChange={onValueChange} ariaLabel="View" />);

    expect(screen.getByRole("tablist", { name: "View" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute("aria-selected", "true");

    await user.click(screen.getByRole("tab", { name: "Assigned to me" }));
    expect(onValueChange).toHaveBeenCalledWith("ME");
  });
});
