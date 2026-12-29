import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { CountedTextarea } from "./CountedTextarea";

function Controlled({ minLength, onChange }: { minLength?: number; onChange?: (value: string) => void }) {
  const [value, setValue] = useState("");
  return (
    <CountedTextarea
      aria-label="Comments"
      value={value}
      maxLength={500}
      minLength={minLength}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe("CountedTextarea", () => {
  it("counts as the user types and hands the text to the parent", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Controlled onChange={onChange} />);

    expect(screen.getByText("0/500")).toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "Comments" }), "Fault");

    expect(screen.getByText("5/500")).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith("Fault");
  });

  it("leaves spaces at the start and end out of the count", async () => {
    const user = userEvent.setup();
    render(<Controlled />);

    await user.type(screen.getByRole("textbox", { name: "Comments" }), "  Fault  ");

    expect(screen.getByText("5/500")).toBeInTheDocument();
  });

  it("shows the minimum only when one is given", () => {
    const { unmount } = render(<Controlled minLength={10} />);
    expect(screen.getByText("At least 10 characters")).toBeInTheDocument();
    unmount();

    render(<Controlled />);
    expect(screen.queryByText(/At least/)).not.toBeInTheDocument();
  });

  it("stops typing at the maximum", () => {
    render(<Controlled />);
    expect(screen.getByRole("textbox", { name: "Comments" })).toHaveAttribute("maxLength", "500");
  });
});
