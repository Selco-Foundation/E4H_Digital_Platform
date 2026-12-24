import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FileField } from "./file-field";

describe("FileField", () => {
  it("shows the placeholder until a file is held, then the file's name", () => {
    const { rerender } = render(
      <FileField label="Template" required fileName={null} placeholder="Choose an .xlsx file" onPick={vi.fn()} />,
    );

    expect(screen.getByRole("button", { name: /Template/ })).toHaveTextContent("Choose an .xlsx file");
    expect(screen.getByText("(required)")).toBeInTheDocument();

    rerender(<FileField label="Template" fileName="icc.xlsx" onPick={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Template/ })).toHaveTextContent("icc.xlsx");
  });

  it("reports the picked file, offering only the accepted types", () => {
    const onPick = vi.fn();
    render(<FileField label="Template" fileName={null} accept={[".xlsx"]} onPick={onPick} />);
    const input = screen.getByTestId("file-field-input");
    const file = new File(["x"], "icc.xlsx");

    fireEvent.change(input, { target: { files: [file] } });

    expect(input).toHaveAttribute("accept", ".xlsx");
    expect(onPick).toHaveBeenCalledWith(file);
  });

  it("can't be used while uploading or disabled", () => {
    const { rerender } = render(<FileField label="Template" fileName={null} uploading onPick={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Template/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Template/ })).toHaveTextContent("Uploading...");

    rerender(<FileField label="Template" fileName={null} disabled onPick={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Template/ })).toBeDisabled();
  });

  it("draws the error border when invalid", () => {
    render(<FileField label="Template" fileName={null} invalid onPick={vi.fn()} />);

    expect(screen.getByRole("button", { name: /Template/ })).toHaveClass("border-2", "border-destructive");
  });
});
