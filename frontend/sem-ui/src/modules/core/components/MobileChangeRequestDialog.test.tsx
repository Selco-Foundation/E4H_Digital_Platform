import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mutate = vi.fn();
const reset = vi.fn();
let canSubmit = true;

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("../hooks/use-create-mobile-change-request", () => ({
  useCreateMobileChangeRequest: () => ({ mutate, reset, isPending: false, canSubmit }),
}));

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return {
    ...actual,
    toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
  };
});

import { toast } from "@/ui";
import { MobileChangeRequestDialog } from "./MobileChangeRequestDialog";

const onOpenChange = vi.fn();

function renderDialog() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MobileChangeRequestDialog
        open
        onOpenChange={onOpenChange}
        currentMobileNumber="9876543210"
      />
    </QueryClientProvider>,
  );
}

function getNumberInput() {
  return screen.getByPlaceholderText("Enter new 10-digit mobile number");
}

beforeEach(() => {
  onOpenChange.mockReset();
  mutate.mockReset();
  reset.mockReset();
  canSubmit = true;
  vi.mocked(toast.success).mockReset();
  vi.mocked(toast.error).mockReset();
});

describe("MobileChangeRequestDialog", () => {
  it("renders the title, +91 prefix, and keeps Submit disabled until the number is valid", async () => {
    const user = userEvent.setup();
    renderDialog();

    expect(screen.getByRole("dialog", { name: "Request to change mobile number" })).toBeInTheDocument();
    expect(screen.getByText("+91")).toBeInTheDocument();
    const submit = screen.getByRole("button", { name: "Submit" });
    expect(submit).toBeDisabled();

    await user.type(getNumberInput(), "91234");
    expect(submit).toBeDisabled();

    await user.type(getNumberInput(), "56789");
    expect(submit).toBeEnabled();
  });

  it("shows no message while typing a partial number, and shows it after leaving the field", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(getNumberInput(), "51234");
    expect(
      screen.queryByText("Enter a valid 10-digit mobile number starting with 6-9"),
    ).not.toBeInTheDocument();

    await user.tab();
    expect(
      await screen.findByText("Enter a valid 10-digit mobile number starting with 6-9"),
    ).toBeInTheDocument();
  });

  it("strips non-digits and caps the input at 10 digits", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(getNumberInput(), "+91 98765 4321099");
    expect(getNumberInput()).toHaveValue("9198765432");
  });

  it("shows the same-number message as soon as 10 digits are in, with Submit disabled", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.type(getNumberInput(), "9876543210");

    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
    expect(
      await screen.findByText("New mobile number must be different from your registered mobile number"),
    ).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("submits the request and shows the Request Submitted view with the new number", async () => {
    const user = userEvent.setup();
    mutate.mockImplementation((_number, options) => options.onSuccess());
    renderDialog();

    await user.type(getNumberInput(), "9123456789");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(mutate).toHaveBeenCalledWith("9123456789", expect.any(Object));
    expect(
      await screen.findByRole("dialog", { name: "Request Submitted" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Mobile number +91 91234 56789")).toBeInTheDocument();
    expect(
      screen.getByText("Your request to update mobile number has been sent to CRM."),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to home" })).toHaveAttribute(
      "href",
      "/sem-ui/employee",
    );
    expect(toast.success).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("shows the backend reason in an error toast and stays open", async () => {
    const user = userEvent.setup();
    mutate.mockImplementation((_number, options) =>
      options.onError({
        response: { data: { Errors: [{ code: "MOBILE_CHANGE_REQUEST_ALREADY_PENDING" }] } },
      }),
    );
    renderDialog();

    await user.type(getNumberInput(), "9123456789");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    await vi.waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "You already have a mobile number change request pending with the CRM",
      ),
    );
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it("Cancel closes the dialog without calling the API", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mutate).not.toHaveBeenCalled();
  });

  it("does not submit without an access token", async () => {
    const user = userEvent.setup();
    canSubmit = false;
    renderDialog();

    await user.type(getNumberInput(), "9123456789");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(mutate).not.toHaveBeenCalled();
  });
});
