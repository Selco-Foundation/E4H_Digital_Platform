import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SuccessDialog } from "./success-dialog";

describe("SuccessDialog", () => {
  it("shows the title, each line and the actions when open", () => {
    render(
      <SuccessDialog open title="Project Created" actions={<button type="button">Go to home</button>}>
        <p>Project Name PRJ-1</p>
        <p>Your project has been created.</p>
      </SuccessDialog>,
    );

    const dialog = screen.getByRole("alertdialog", { name: "Project Created" });
    expect(dialog).toHaveTextContent("Project Name PRJ-1");
    expect(dialog).toHaveTextContent("Your project has been created.");
    expect(screen.getByRole("button", { name: "Go to home" })).toBeInTheDocument();
  });

  it("renders nothing while closed", () => {
    render(
      <SuccessDialog open={false} title="Project Created" actions={null}>
        <p>Hidden</p>
      </SuccessDialog>,
    );

    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
