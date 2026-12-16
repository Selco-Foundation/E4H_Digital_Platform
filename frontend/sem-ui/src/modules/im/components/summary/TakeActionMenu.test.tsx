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

  it("names Assign by the ticket's state and shows how many send-backs are used", async () => {
    const user = userEvent.setup();
    render(
      <TakeActionMenu
        actions={["ASSIGN", "OOS_SEND_BACK", "ASSIGN_NEW_VENDOR"]}
        onSelect={vi.fn()}
        currentState="OUT_OF_SCOPE"
        usage={{ OOS_SEND_BACK: { used: 1, limit: 3 } }}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Take action" }));
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Issue fixed - assign back to vendor",
      "Not out of scope - send back to vendor (1 of 3 used)",
      "Assign to another vendor",
    ]);
  });
});
