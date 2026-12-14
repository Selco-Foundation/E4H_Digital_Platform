import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockNavigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
}));

// The layout's banner/logo logic is covered in AuthLayout.test.tsx.
vi.mock("../../components/AuthLayout", () => ({
  AuthLayout: ({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) => (
    <div>
      <h1>{title}</h1>
      <p>{subtitle}</p>
      {children}
    </div>
  ),
}));

vi.mock("../../utils/password-change-required", () => ({
  clearPasswordChangeCheck: vi.fn(),
}));

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, changePasswordInSession: vi.fn(), logoutUser: vi.fn() };
});

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return { ...actual, toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } };
});

import { changePasswordInSession, employeeLoginPath, logoutUser, useAuthStore } from "@/shared";
import { toast } from "@/ui";
import { clearPasswordChangeCheck } from "../../utils/password-change-required";
import { ForcedChangePasswordPage } from "./ForcedChangePasswordPage";

const authedUser = { uuid: "u1", userName: "jdoe", tenantId: "in.t1", roles: [] };
const initialAuthState = useAuthStore.getState();

function input(name: "currentPassword" | "newPassword" | "confirmPassword") {
  const element = document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!element) {
    throw new Error(`input[name="${name}"] not found`);
  }
  return element;
}

async function fill(
  user: ReturnType<typeof userEvent.setup>,
  values: { current?: string; next?: string; confirm?: string },
) {
  if (values.current) await user.type(input("currentPassword"), values.current);
  if (values.next) await user.type(input("newPassword"), values.next);
  if (values.confirm) await user.type(input("confirmPassword"), values.confirm);
}

const submitButton = () => screen.getByRole("button", { name: "Change Password" });

beforeEach(() => {
  mockNavigate.mockReset();
  mockNavigate.mockResolvedValue(undefined);
  vi.mocked(changePasswordInSession).mockReset();
  vi.mocked(logoutUser).mockReset().mockResolvedValue(undefined);
  vi.mocked(clearPasswordChangeCheck).mockReset();
  vi.mocked(toast.error).mockReset();
  useAuthStore.setState({
    user: authedUser,
    accessToken: "token-1",
    employeeTenantId: "in.t1",
    isAuthenticated: true,
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
});

describe("ForcedChangePasswordPage", () => {
  it("shows the forced-change copy and the password rules", () => {
    render(<ForcedChangePasswordPage />);

    expect(screen.getByRole("heading", { name: "Set a new password" })).toBeInTheDocument();
    expect(screen.getByText("7 to 15 characters")).toBeInTheDocument();
    expect(screen.getByText("At least one number")).toBeInTheDocument();
    expect(screen.getByText("No spaces")).toBeInTheDocument();
  });

  it("ticks each rule as the new password meets it", async () => {
    const user = userEvent.setup();
    render(<ForcedChangePasswordPage />);
    const rule = (text: string) => screen.getByText(text).closest("li");

    expect(rule("At least one number")).toHaveAttribute("data-passed", "false");
    await user.type(input("newPassword"), "abc1");
    expect(rule("At least one number")).toHaveAttribute("data-passed", "true");
    expect(rule("7 to 15 characters")).toHaveAttribute("data-passed", "false");
  });

  it("keeps Change Password disabled until the fields are filled and the new password is valid", async () => {
    const user = userEvent.setup();
    render(<ForcedChangePasswordPage />);

    expect(submitButton()).toBeDisabled();
    await fill(user, { current: "Temp@123", next: "abcdefgh", confirm: "abcdefgh" });
    expect(submitButton()).toBeDisabled();

    await user.clear(input("newPassword"));
    await user.type(input("newPassword"), "abc123!");
    expect(submitButton()).toBeEnabled();
  });

  it("shows a mismatch under Confirm Password and does not call the API", async () => {
    const user = userEvent.setup();
    render(<ForcedChangePasswordPage />);

    await fill(user, { current: "Temp@123", next: "abc123!", confirm: "abc123?" });
    await user.click(submitButton());

    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
    expect(changePasswordInSession).not.toHaveBeenCalled();
  });

  it("refuses a new password equal to the current one", async () => {
    const user = userEvent.setup();
    render(<ForcedChangePasswordPage />);

    await fill(user, { current: "abc123!", next: "abc123!", confirm: "abc123!" });
    await user.click(submitButton());

    expect(
      await screen.findByText("The new password must be different from your current password"),
    ).toBeInTheDocument();
    expect(changePasswordInSession).not.toHaveBeenCalled();
  });

  it("changes the password through the logged-in endpoint, ends the session and returns to login", async () => {
    const user = userEvent.setup();
    vi.mocked(changePasswordInSession).mockResolvedValue(undefined);
    render(<ForcedChangePasswordPage />);

    await fill(user, { current: " Temp@123 ", next: "abc123!", confirm: "abc123!" });
    await user.click(submitButton());

    expect(changePasswordInSession).toHaveBeenCalledWith(
      {
        existingPassword: "Temp@123",
        newPassword: "abc123!",
        confirmPassword: "abc123!",
        username: "jdoe",
        tenantId: "in.t1",
      },
      "token-1",
      authedUser,
    );
    expect(await screen.findByText("Password updated successfully")).toBeInTheDocument();
    await waitFor(() => expect(useAuthStore.getState().accessToken).toBeNull());
    expect(logoutUser).toHaveBeenCalledWith("token-1", "in.t1");
    expect(clearPasswordChangeCheck).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "OK" }));
    expect(mockNavigate).toHaveBeenCalledWith({ to: employeeLoginPath(), replace: true });
  });

  it("shows a wrong current password under that field", async () => {
    const user = userEvent.setup();
    vi.mocked(changePasswordInSession).mockRejectedValue({
      response: { data: { error: { message: "Invalid username or password" } } },
    });
    render(<ForcedChangePasswordPage />);

    await fill(user, { current: "Wrong@123", next: "abc123!", confirm: "abc123!" });
    await user.click(submitButton());

    expect(await screen.findByText("Your current password is incorrect")).toBeInTheDocument();
    expect(useAuthStore.getState().accessToken).toBe("token-1");
  });

  it("toasts any other failure with the backend message", async () => {
    const user = userEvent.setup();
    vi.mocked(changePasswordInSession).mockRejectedValue({
      response: { data: { Errors: [{ code: "X", message: "Server said no" }] } },
    });
    render(<ForcedChangePasswordPage />);

    await fill(user, { current: "Temp@123", next: "abc123!", confirm: "abc123!" });
    await user.click(submitButton());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Could not change your password. Please try again", {
        description: "Server said no",
      }),
    );
  });

  it("Log out ends the session without changing the password", async () => {
    const user = userEvent.setup();
    render(<ForcedChangePasswordPage />);

    await user.click(screen.getByRole("button", { name: "Log out" }));

    await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith({ to: employeeLoginPath(), replace: true }));
    expect(logoutUser).toHaveBeenCalledWith("token-1", "in.t1");
    expect(useAuthStore.getState().accessToken).toBeNull();
    expect(changePasswordInSession).not.toHaveBeenCalled();
  });
});
