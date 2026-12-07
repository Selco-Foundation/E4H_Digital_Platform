import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mutate = vi.fn();

vi.mock("../hooks/use-cancel-mobile-change-request", () => ({
  useCancelMobileChangeRequest: () => ({ mutate, isPending: false }),
}));

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return {
    ...actual,
    toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
  };
});

import { toast } from "@/ui";
import { MobileChangeRequestStatus } from "./MobileChangeRequestStatus";

const onRetry = vi.fn();
const pending = {
  id: "r1",
  status: "PENDING",
  isPending: true,
  newMobileNumber: "8799350823",
  createdTime: new Date(2026, 4, 30).getTime(),
};

beforeEach(() => {
  mutate.mockReset();
  onRetry.mockReset();
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
});

describe("MobileChangeRequestStatus", () => {
  it("shows a pending request with its number, raised-on date and Cancel Request", () => {
    render(<MobileChangeRequestStatus latest={pending} isError={false} onRetry={onRetry} />);

    expect(screen.getByText("Mobile number change request")).toBeInTheDocument();
    expect(screen.getByText("Pending")).toBeInTheDocument();
    expect(screen.getByText("+91 87993 50823")).toBeInTheDocument();
    expect(screen.getByText("30-05-2026")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel Request" })).toBeEnabled();
  });

  it("cancels only after confirmation and shows the success toast", async () => {
    const user = userEvent.setup();
    mutate.mockImplementation((_id, options) => options.onSuccess());
    render(<MobileChangeRequestStatus latest={pending} isError={false} onRetry={onRetry} />);

    await user.click(screen.getByRole("button", { name: "Cancel Request" }));
    expect(screen.getByRole("alertdialog", { name: "Cancel this request?" })).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Yes, cancel request" }));

    expect(mutate).toHaveBeenCalledWith("r1", expect.any(Object));
    expect(toast.success).toHaveBeenCalledWith("Your request has been cancelled");
  });

  it("keeps the request when the user backs out of the confirmation", async () => {
    const user = userEvent.setup();
    render(<MobileChangeRequestStatus latest={pending} isError={false} onRetry={onRetry} />);

    await user.click(screen.getByRole("button", { name: "Cancel Request" }));
    await user.click(screen.getByRole("button", { name: "No, keep it" }));

    expect(mutate).not.toHaveBeenCalled();
  });

  it("shows the mapped backend error when the cancel fails", async () => {
    const user = userEvent.setup();
    mutate.mockImplementation((_id, options) =>
      options.onError({
        response: { data: { Errors: [{ code: "MOBILE_CHANGE_REQUEST_NOT_PENDING" }] } },
      }),
    );
    render(<MobileChangeRequestStatus latest={pending} isError={false} onRetry={onRetry} />);

    await user.click(screen.getByRole("button", { name: "Cancel Request" }));
    await user.click(screen.getByRole("button", { name: "Yes, cancel request" }));

    expect(toast.error).toHaveBeenCalledWith("This request has already been processed");
  });

  it("shows a rejected request with the CRM's remark", () => {
    render(
      <MobileChangeRequestStatus
        latest={{ id: "r1", status: "REJECTED", isPending: false, newMobileNumber: "8799350823", comment: "Number in use" }}
        isError={false}
        onRetry={onRetry}
      />,
    );

    expect(screen.getByText("Rejected")).toBeInTheDocument();
    expect(screen.getByText("Number in use")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cancel Request" })).not.toBeInTheDocument();
  });

  it("shows the approved note only within two days of approval", () => {
    const { rerender } = render(
      <MobileChangeRequestStatus
        latest={{ id: "r1", status: "APPROVED", isPending: false, actionTime: Date.now() }}
        isError={false}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText(/Your registered mobile number was updated on/)).toBeInTheDocument();

    rerender(
      <MobileChangeRequestStatus
        latest={{ id: "r1", status: "APPROVED", isPending: false, actionTime: Date.now() - 3 * 24 * 60 * 60 * 1000 }}
        isError={false}
        onRetry={onRetry}
      />,
    );
    expect(screen.queryByText(/Your registered mobile number was updated on/)).not.toBeInTheDocument();
  });

  it("shows nothing for no request or a cancelled one", () => {
    const { container, rerender } = render(
      <MobileChangeRequestStatus latest={undefined} isError={false} onRetry={onRetry} />,
    );
    expect(container).toBeEmptyDOMElement();

    rerender(
      <MobileChangeRequestStatus
        latest={{ id: "r1", status: "CANCELLED", isPending: false }}
        isError={false}
        onRetry={onRetry}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("shows an error with Retry when the lookup fails", async () => {
    const user = userEvent.setup();
    render(<MobileChangeRequestStatus latest={undefined} isError onRetry={onRetry} />);

    expect(screen.getByText("Something went wrong. Please try again")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
