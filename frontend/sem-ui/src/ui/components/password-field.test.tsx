import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { PasswordField } from "./password-field";

describe("PasswordField", () => {
  it("names the box by its label and describes it by the hint, then by the error", () => {
    const { rerender } = render(<PasswordField label="PoC Password" value="" hint="7 to 15 characters" onChange={vi.fn()} />);
    expect(screen.getByLabelText("PoC Password")).toHaveAccessibleDescription("7 to 15 characters");

    rerender(<PasswordField label="PoC Password" value="" hint="7 to 15 characters" error="Too short" onChange={vi.fn()} />);
    expect(screen.getByLabelText("PoC Password")).toHaveAccessibleDescription("Too short");
    expect(screen.getByLabelText("PoC Password")).toBeInvalid();
  });

  it("shows and hides what was typed", async () => {
    render(<PasswordField label="PoC Password" value="secret@1" onChange={vi.fn()} />);
    expect(screen.getByLabelText("PoC Password")).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("PoC Password")).toHaveAttribute("type", "text");
  });
});
