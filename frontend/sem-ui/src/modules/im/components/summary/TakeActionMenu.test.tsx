import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TakeActionMenu } from "./TakeActionMenu";

describe("TakeActionMenu", () => {
  it("opens the user's actions and hands back the one picked", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<TakeActionMenu actions={["MARK_OUT_OF_SCOPE", "OUT_OF_WARRANTY", "RESOLVE"]} onSelect={onSelect} />);

    await user.click(screen.getByRole("button", { name: "Take action" }));
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Out of Scope",
      "Out of Warranty",
      "Resolve",
    ]);

    await user.click(screen.getByRole("menuitem", { name: "Resolve" }));
    expect(onSelect).toHaveBeenCalledWith("RESOLVE");
  });
});
