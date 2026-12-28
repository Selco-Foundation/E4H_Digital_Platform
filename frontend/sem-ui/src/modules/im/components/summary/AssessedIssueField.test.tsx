import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../hooks/use-assessed-issue-options", () => ({ useAssessedIssueOptions: vi.fn() }));

import { useAssessedIssueOptions } from "../../hooks/use-assessed-issue-options";
import type { AssessedIssue } from "../../types/incident-details";
import type { AssessedIssueRule } from "../../utils/assessed-issue";
import { AssessedIssueField } from "./AssessedIssueField";

const SUB_TYPES: Record<string, Array<{ value: string; label: string }>> = {
  Battery: [
    { value: "Burnt", label: "Burnt" },
    { value: "NotCharging", label: "Not charging" },
  ],
  Inverter: [{ value: "NoDisplay", label: "No display" }],
  "RMS Device": [{ value: "NoData", label: "No data" }],
  Uninstall: [{ value: "UninstallSolarSystem", label: "Solar System" }],
};

const EDITABLE: AssessedIssueRule = { show: true, subTypeEditable: true };
const LOCKED: AssessedIssueRule = { show: true, typeLocked: "RMS Device", subTypeEditable: true };

/** The field with its value held as the dialog holds it; onChange sees every change. */
function Harness({ rule, initial, onChange }: { rule: AssessedIssueRule; initial: AssessedIssue; onChange: (value: AssessedIssue) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <AssessedIssueField
      rule={rule}
      prompt="Was the problem different from what was reported?"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

beforeEach(() => {
  Element.prototype.hasPointerCapture ??= () => false;
  Element.prototype.setPointerCapture ??= () => {};
  Element.prototype.releasePointerCapture ??= () => {};
  Element.prototype.scrollIntoView ??= () => {};
  vi.mocked(useAssessedIssueOptions).mockImplementation((type) => ({
    types: [
      { value: "Battery", label: "Battery" },
      { value: "Inverter", label: "Inverter" },
      { value: "RMS Device", label: "RMS Device" },
      { value: "Uninstall", label: "Uninstall" },
    ],
    subTypes: type ? (SUB_TYPES[type] ?? []) : [],
    isLoading: false,
  }));
});

describe("AssessedIssueField", () => {
  it("shows the prompt, and lists the sub-types of the picked type only", async () => {
    const user = userEvent.setup();
    render(<Harness rule={EDITABLE} initial={{ type: "", subType: "" }} onChange={vi.fn()} />);

    expect(screen.getByRole("group", { name: /Assessed issue/ })).toBeInTheDocument();
    expect(screen.getByText("Was the problem different from what was reported?")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Issue Sub-Type" })).toBeDisabled();

    await user.click(screen.getByRole("combobox", { name: "Issue Type" }));
    await user.click(screen.getByRole("option", { name: "Battery" }));
    await user.click(screen.getByRole("combobox", { name: "Issue Sub-Type" }));

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Select issue sub-type", "Burnt", "Not charging"]);
  });

  it("clears the sub-type when the type changes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness rule={EDITABLE} initial={{ type: "Battery", subType: "Burnt" }} onChange={onChange} />);

    expect(screen.getByRole("combobox", { name: "Issue Sub-Type" })).toHaveTextContent("Burnt");
    await user.click(screen.getByRole("combobox", { name: "Issue Type" }));
    await user.click(screen.getByRole("option", { name: "Inverter" }));

    expect(onChange).toHaveBeenLastCalledWith({ type: "Inverter", subType: "" });
    expect(screen.getByRole("combobox", { name: "Issue Sub-Type" })).toHaveTextContent("Select");
  });

  it("keeps a locked type fixed to RMS Device, and sets it with the sub-type", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness rule={LOCKED} initial={{ type: "", subType: "" }} onChange={onChange} />);

    const type = screen.getByRole("combobox", { name: "Issue Type" });
    expect(type).toBeDisabled();
    expect(type).toHaveTextContent("RMS Device");

    await user.click(screen.getByRole("combobox", { name: "Issue Sub-Type" }));
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual(["Select issue sub-type", "No data"]);
    await user.click(screen.getByRole("option", { name: "No data" }));

    expect(onChange).toHaveBeenLastCalledWith({ type: "RMS Device", subType: "NoData" });
  });

  it("fills and locks the one sub-type of Uninstall, as Raise Ticket does", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness rule={EDITABLE} initial={{ type: "Battery", subType: "Burnt" }} onChange={onChange} />);

    await user.click(screen.getByRole("combobox", { name: "Issue Type" }));
    await user.click(screen.getByRole("option", { name: "Uninstall" }));

    expect(onChange).toHaveBeenLastCalledWith({ type: "Uninstall", subType: "UninstallSolarSystem" });
    const subType = screen.getByRole("combobox", { name: "Issue Sub-Type" });
    expect(subType).toBeDisabled();
    expect(subType).toHaveTextContent("Solar System");
  });

  it("goes back to blank through the filler option", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness rule={EDITABLE} initial={{ type: "Battery", subType: "" }} onChange={onChange} />);

    expect(screen.queryByRole("button", { name: "Clear" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("combobox", { name: "Issue Type" }));
    await user.click(screen.getByRole("option", { name: "Select issue type" }));

    expect(onChange).toHaveBeenLastCalledWith({ type: "", subType: "" });
    expect(screen.getByRole("combobox", { name: "Issue Type" })).toHaveTextContent("Select issue type");
  });
});
