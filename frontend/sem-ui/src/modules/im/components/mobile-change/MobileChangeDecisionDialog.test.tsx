import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { MobileChangeDecisionDialog } from "./MobileChangeDecisionDialog";

const request = {
  id: "r1",
  userName: "Ravi Kumar",
  currentMobileNumber: "9845012345",
  newMobileNumber: "9741122334",
  status: "PENDING",
  isPending: true,
};

describe("MobileChangeDecisionDialog", () => {
  it("approves with an optional comment, telling the CRM what will change", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <MobileChangeDecisionDialog decision="APPROVE" request={request} isSubmitting={false} onConfirm={onConfirm} onClose={vi.fn()} />,
    );

    expect(screen.getByRole("heading", { name: "Approve mobile number change" })).toBeInTheDocument();
    expect(
      screen.getByText("The registered number of Ravi Kumar will change from +91 9845012345 to +91 9741122334."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Comment (optional)")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Approve" }));

    expect(onConfirm).toHaveBeenCalledWith("");
  });

  it("requires a reason to reject and sends it trimmed", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(
      <MobileChangeDecisionDialog decision="REJECT" request={request} isSubmitting={false} onConfirm={onConfirm} onClose={vi.fn()} />,
    );

    expect(screen.getByText("The registered number of Ravi Kumar will stay +91 9845012345. The user will see your remark.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reject" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Please enter the reason for rejecting this request");
    expect(onConfirm).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Comment/), "  Wrong facility  ");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reject" }));

    expect(onConfirm).toHaveBeenCalledWith("Wrong facility");
  });

  it("disables the confirm button while the call runs", () => {
    render(
      <MobileChangeDecisionDialog decision="APPROVE" request={request} isSubmitting onConfirm={vi.fn()} onClose={vi.fn()} />,
    );

    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
  });

  it("closes on Go Back", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <MobileChangeDecisionDialog decision="APPROVE" request={request} isSubmitting={false} onConfirm={vi.fn()} onClose={onClose} />,
    );

    await user.click(screen.getByRole("button", { name: "Go Back" }));

    expect(onClose).toHaveBeenCalled();
  });
});
