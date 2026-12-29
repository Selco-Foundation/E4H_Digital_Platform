import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockNavigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
}));

vi.mock("../hooks/use-profile-validation-config", async () => {
  const { DEFAULT_PROFILE_VALIDATION_CONFIG } = await import("../utils/profile-validation");
  return { useProfileValidationConfig: () => DEFAULT_PROFILE_VALIDATION_CONFIG };
});

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return {
    ...actual,
    changePasswordInSession: vi.fn(),
  };
});

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return {
    ...actual,
    toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
  };
});

import {
  changePasswordInSession,
  employeeLoginPath,
  useAuthStore,
  useJurisdictionStore,
} from "@/shared";
import { toast } from "@/ui";
import { ChangePasswordSection } from "./ChangePasswordSection";

const authedUser = { uuid: "u1", userName: "jdoe", roles: [] };
const initialAuthState = useAuthStore.getState();
const initialJurisdictionState = useJurisdictionStore.getState();

// PasswordFormField puts FormControl's id on a wrapper div, so the label isn't
// associated with the <input>; query by react-hook-form's `name` instead.
function getPasswordInput(name: "currentPassword" | "newPassword" | "confirmPassword") {
  const input = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!input) {
    throw new Error(`input[name="${name}"] not found`);
  }
  return input;
}

async function fillAllFields(
  user: ReturnType<typeof userEvent.setup>,
  values: { current?: string; next?: string; confirm?: string },
) {
  if (values.current !== undefined) {
    await user.type(getPasswordInput("currentPassword"), values.current);
  }
  if (values.next !== undefined) {
    await user.type(getPasswordInput("newPassword"), values.next);
  }
  if (values.confirm !== undefined) {
    await user.type(getPasswordInput("confirmPassword"), values.confirm);
  }
}

beforeEach(() => {
  mockNavigate.mockReset();
  mockNavigate.mockReturnValue(Promise.resolve());
  vi.mocked(changePasswordInSession).mockReset();
  vi.mocked(toast.error).mockReset();
  useAuthStore.setState({
    user: authedUser,
    accessToken: "token-1",
    employeeTenantId: "tenant-1",
    isAuthenticated: true,
  });
  useJurisdictionStore.setState({ boundaries: { district: "D1" } as never, hrmsUser: {} as never });
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
  useJurisdictionStore.setState(initialJurisdictionState, true);
});

describe("ChangePasswordSection", () => {
  it("keeps Change Password disabled until all three fields have a value", async () => {
    const user = userEvent.setup();
    render(<ChangePasswordSection />);
    const saveButton = screen.getByRole("button", { name: "Change Password" });

    expect(saveButton).toBeDisabled();
    await fillAllFields(user, { current: "old-pass", next: "New-pass1" });
    expect(saveButton).toBeDisabled();
    await fillAllFields(user, { confirm: "New-pass1" });
    expect(saveButton).toBeEnabled();
  });

  it("Cancel clears the entered passwords", async () => {
    const user = userEvent.setup();
    render(<ChangePasswordSection />);
    const cancelButton = screen.getByRole("button", { name: "Cancel" });

    expect(cancelButton).toBeDisabled();
    await fillAllFields(user, { current: "old-pass", next: "New-pass1", confirm: "New-pass1" });
    await user.click(cancelButton);

    expect(getPasswordInput("currentPassword")).toHaveValue("");
    expect(getPasswordInput("newPassword")).toHaveValue("");
    expect(getPasswordInput("confirmPassword")).toHaveValue("");
  });

  it("shows the password rule under a field as soon as its value breaks it", async () => {
    const user = userEvent.setup();
    render(<ChangePasswordSection />);

    await user.type(getPasswordInput("newPassword"), "short");
    expect(
      screen.getByText("Password must be 8-15 characters: letters, digits or @ # $ %"),
    ).toBeInTheDocument();

    await user.type(getPasswordInput("newPassword"), "enough1");
    expect(
      screen.queryByText("Password must be 8-15 characters: letters, digits or @ # $ %"),
    ).not.toBeInTheDocument();
  });

  it("shows a mismatch toast and does not call the API", async () => {
    const user = userEvent.setup();
    render(<ChangePasswordSection />);

    await fillAllFields(user, { current: "Oldpass@1", next: "Newpass@1", confirm: "Different@1" });
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(toast.error).toHaveBeenCalledWith("Passwords do not match");
    expect(changePasswordInSession).not.toHaveBeenCalled();
  });

  it("shows the invalid-password toast when the new password breaks the rule", async () => {
    const user = userEvent.setup();
    render(<ChangePasswordSection />);

    await fillAllFields(user, { current: "Oldpass@1", next: "New-pass1", confirm: "New-pass1" });
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(toast.error).toHaveBeenCalledWith(
      "Password must be 8-15 characters: letters, digits or @ # $ %",
    );
    expect(changePasswordInSession).not.toHaveBeenCalled();
  });

  it("asks for all fields when one is only spaces", async () => {
    const user = userEvent.setup();
    render(<ChangePasswordSection />);

    await fillAllFields(user, { current: "   ", next: "Newpass@1", confirm: "Newpass@1" });
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(toast.error).toHaveBeenCalledWith("All password fields are required");
    expect(changePasswordInSession).not.toHaveBeenCalled();
  });

  it("still submits when only the current password breaks the rule", async () => {
    const user = userEvent.setup();
    vi.mocked(changePasswordInSession).mockResolvedValue(undefined);
    render(<ChangePasswordSection />);

    await fillAllFields(user, { current: "old-pass", next: "Newpass@1", confirm: "Newpass@1" });
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(changePasswordInSession).toHaveBeenCalledOnce();
  });

  it("submits, then clears the session and returns to login on confirm", async () => {
    const user = userEvent.setup();
    vi.mocked(changePasswordInSession).mockResolvedValue(undefined);
    render(<ChangePasswordSection />);

    await fillAllFields(user, { current: " Oldpass@1 ", next: "Newpass@1", confirm: "Newpass@1" });
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    expect(changePasswordInSession).toHaveBeenCalledWith(
      {
        existingPassword: "Oldpass@1",
        newPassword: "Newpass@1",
        confirmPassword: "Newpass@1",
        username: "jdoe",
        tenantId: "tenant-1",
      },
      "token-1",
      authedUser,
    );

    expect(await screen.findByText("Password updated successfully")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "OK" }));

    expect(mockNavigate).toHaveBeenCalledWith({ to: employeeLoginPath() });
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(useJurisdictionStore.getState().boundaries).toBeNull();
  });

  it("shows the backend's error description in the toast", async () => {
    const user = userEvent.setup();
    vi.mocked(changePasswordInSession).mockRejectedValue({
      response: { data: { Errors: [{ code: "X", description: "Invalid current password" }] } },
    });
    render(<ChangePasswordSection />);

    await fillAllFields(user, { current: "Oldpass@1", next: "Newpass@1", confirm: "Newpass@1" });
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("Invalid current password"));
  });

  it("shows the generic failure toast when the backend gives no description", async () => {
    const user = userEvent.setup();
    vi.mocked(changePasswordInSession).mockRejectedValue(new Error("boom"));
    render(<ChangePasswordSection />);

    await fillAllFields(user, { current: "Oldpass@1", next: "Newpass@1", confirm: "Newpass@1" });
    await user.click(screen.getByRole("button", { name: "Change Password" }));

    await vi.waitFor(() => expect(toast.error).toHaveBeenCalledWith("Failed to update password"));
  });
});
