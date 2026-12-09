import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LoginRouteSearch } from "../../routes";

const mockNavigate = vi.fn();
let mockSearch: LoginRouteSearch = {};

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useSearch: () => mockSearch,
  Link: ({
    to,
    children,
    ...rest
  }: {
    to: string;
    children: React.ReactNode;
  }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return {
    ...actual,
    loginUser: vi.fn(),
    resolveQrLogin: vi.fn(),
    filterRolesForEmployeeTenant: vi.fn((user: unknown) => user),
    hydrateEmployeeJurisdictions: vi.fn(),
    useLoginBannerImages: vi.fn().mockReturnValue([]),
  };
});

vi.mock("../../components/MobileOtpLogin", () => ({
  MobileOtpLogin: ({
    onAuthenticated,
  }: {
    onAuthenticated: (response: unknown) => Promise<void>;
  }) => (
    <button
      type="button"
      onClick={() =>
        void onAuthenticated({
          access_token: "otp-access-token",
          refresh_token: "otp-refresh-token",
          UserRequest: { uuid: "u2", userName: "otp-user", tenantId: "tenant-2", roles: [] },
        })
      }
    >
      mock otp login
    </button>
  ),
}));

vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return {
    ...actual,
    toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() },
    LanguageSwitcher: () => null,
  };
});

import {
  employeeHomePath,
  filterRolesForEmployeeTenant,
  hydrateEmployeeJurisdictions,
  isSessionRemembered,
  loginUser,
  resolveQrLogin,
  tenantId,
  useAuthStore,
  useJurisdictionStore,
} from "@/shared";
import { toast } from "@/ui";
import { LoginPage } from "./LoginPage";

function renderPage() {
  return render(<LoginPage />);
}

// The "Username" tab labels its tab panel too, so query the textbox by role.
function getUsernameInput() {
  return screen.getByRole("textbox", { name: /^Username/ });
}

// PasswordFormField wraps its <input> in a "show/hide" <div> inside
// FormControl, so FormControl's id/aria-* land on that wrapper div instead
// of the input — breaking the label's `for` association (a real a11y bug,
// noted in the final report). Querying by react-hook-form's `name` attribute
// works around it for these tests.
function getPasswordInput() {
  const input = document.querySelector<HTMLInputElement>('input[name="password"]');
  if (!input) {
    throw new Error('input[name="password"] not found');
  }
  return input;
}

const initialAuthState = useAuthStore.getState();
const initialJurisdictionState = useJurisdictionStore.getState();

beforeEach(() => {
  mockSearch = {};
  mockNavigate.mockReset();
  mockNavigate.mockReturnValue(Promise.resolve());
  vi.mocked(loginUser).mockReset();
  vi.mocked(resolveQrLogin).mockReset();
  vi.mocked(hydrateEmployeeJurisdictions).mockReset();
  vi.mocked(filterRolesForEmployeeTenant).mockImplementation((user: unknown) => user as never);
  useAuthStore.setState(initialAuthState, true);
  useJurisdictionStore.setState(initialJurisdictionState, true);
  window.globalConfigs = { getConfig: () => undefined };
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  useAuthStore.setState(initialAuthState, true);
  useJurisdictionStore.setState(initialJurisdictionState, true);
});

describe("LoginPage", () => {
  it("renders the welcome title and the username/password fields", () => {
    renderPage();

    expect(screen.getByRole("heading", { name: "Welcome" })).toBeInTheDocument();
    expect(getUsernameInput()).toBeInTheDocument();
    expect(getPasswordInput()).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Forgot Password?" })).toBeInTheDocument();
  });

  it("shows the toll-free help in the footer", () => {
    renderPage();

    expect(screen.getByText(/Unable to log in\?/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Call toll-free" })).toBeInTheDocument();
  });

  it("shows required-field validation messages and does not call loginUser when submitted empty", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole("button", { name: "Log in" }));

    expect(await screen.findByText("Username is required")).toBeInTheDocument();
    expect(screen.getByText("Password is required")).toBeInTheDocument();
    expect(loginUser).not.toHaveBeenCalled();
  });

  describe("QR login prefill", () => {
    it("shows a resolving indicator, then prefills the username once resolveQrLogin resolves", async () => {
      mockSearch = { tenantId: "qr-tenant", facilityId: "qr-facility" };
      vi.mocked(resolveQrLogin).mockResolvedValue({ userName: "qr-user" });
      renderPage();

      expect(screen.getByText("Reading QR code details...")).toBeInTheDocument();
      expect(getUsernameInput()).toBeDisabled();

      await vi.waitFor(() =>
        expect(screen.queryByText("Reading QR code details...")).not.toBeInTheDocument(),
      );
      expect(getUsernameInput()).toHaveValue("qr-user");
      expect(resolveQrLogin).toHaveBeenCalledWith({
        tenantId: "qr-tenant",
        facilityId: "qr-facility",
      });
    });

    it("shows a sign-in failure toast when the QR code can't be resolved", async () => {
      mockSearch = { tenantId: "qr-tenant", facilityId: "qr-facility" };
      vi.mocked(resolveQrLogin).mockRejectedValue(new Error("not found"));
      renderPage();

      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith("Sign in failed", {
          description: "We couldn't recognize this QR code. Please log in manually.",
        }),
      );
    });
  });

  describe("submitting", () => {
    function mockSuccessfulLogin() {
      vi.mocked(loginUser).mockResolvedValue({
        access_token: "access-token",
        refresh_token: "refresh-token",
        UserRequest: {
          uuid: "u1",
          name: "Jo",
          userName: "jo",
          tenantId: "tenant-1",
          roles: [{ code: "SOME_ROLE", tenantId: "tenant-1" }],
        },
      });
      vi.mocked(hydrateEmployeeJurisdictions).mockResolvedValue({
        hrmsUser: { code: "jo" } as never,
        boundaries: { district: "D1" } as never,
      });
    }

    it("logs in, stores the session/jurisdiction, toasts success and navigates home by default", async () => {
      const user = userEvent.setup();
      mockSuccessfulLogin();
      renderPage();

      await user.type(getUsernameInput(), "  jo  ");
      await user.type(getPasswordInput(), "  secret  ");
      await user.click(screen.getByRole("button", { name: "Log in" }));

      await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Signed in successfully"));

      expect(loginUser).toHaveBeenCalledWith({
        username: "jo",
        password: "secret",
        tenantId: tenantId(),
      });
      expect(useAuthStore.getState().accessToken).toBe("access-token");
      expect(useAuthStore.getState().employeeTenantId).toBe("tenant-1");
      expect(useJurisdictionStore.getState().boundaries).toEqual({ district: "D1" });
      expect(mockNavigate).toHaveBeenCalledWith({ to: employeeHomePath() });
    });

    it("has Remember me ticked by default and keeps the session in localStorage", async () => {
      const user = userEvent.setup();
      mockSuccessfulLogin();
      renderPage();

      expect(screen.getByRole("checkbox", { name: "Remember me" })).toBeChecked();

      await user.type(getUsernameInput(), "jo");
      await user.type(getPasswordInput(), "secret");
      await user.click(screen.getByRole("button", { name: "Log in" }));
      await vi.waitFor(() => expect(toast.success).toHaveBeenCalled());

      expect(isSessionRemembered()).toBe(true);
      expect(localStorage.getItem("sem-auth")).toContain("access-token");
      expect(sessionStorage.getItem("sem-auth")).toBeNull();
    });

    it("keeps the session only for the tab when Remember me is unticked", async () => {
      const user = userEvent.setup();
      mockSuccessfulLogin();
      renderPage();

      await user.click(screen.getByRole("checkbox", { name: "Remember me" }));
      await user.type(getUsernameInput(), "jo");
      await user.type(getPasswordInput(), "secret");
      await user.click(screen.getByRole("button", { name: "Log in" }));
      await vi.waitFor(() => expect(toast.success).toHaveBeenCalled());

      expect(isSessionRemembered()).toBe(false);
      expect(sessionStorage.getItem("sem-auth")).toContain("access-token");
      expect(sessionStorage.getItem("sem-jurisdiction")).toContain("D1");
      expect(localStorage.getItem("sem-auth")).toBeNull();
      expect(localStorage.getItem("sem-jurisdiction")).toBeNull();
    });

    it("redirects to the 'from' path when present in the search params", async () => {
      const user = userEvent.setup();
      mockSearch = { from: "/employee/some/path?x=1" };
      mockSuccessfulLogin();
      renderPage();

      await user.type(getUsernameInput(), "jo");
      await user.type(getPasswordInput(), "secret");
      await user.click(screen.getByRole("button", { name: "Log in" }));

      await vi.waitFor(() =>
        expect(mockNavigate).toHaveBeenCalledWith({ to: "/employee/some/path?x=1" }),
      );
    });

    it("redirects to a 'from' path containing an encoded id segment without further decoding it", async () => {
      const user = userEvent.setup();
      mockSearch = { from: "/livelihood-ui/employee/eu/facilities/ED%2F2026%2F0013" };
      mockSuccessfulLogin();
      renderPage();

      await user.type(getUsernameInput(), "jo");
      await user.type(getPasswordInput(), "secret");
      await user.click(screen.getByRole("button", { name: "Log in" }));

      await vi.waitFor(() =>
        expect(mockNavigate).toHaveBeenCalledWith({
          to: "/livelihood-ui/employee/eu/facilities/ED%2F2026%2F0013",
        }),
      );
    });


    it("shows the OAuth error description when the login request fails with one", async () => {
      const user = userEvent.setup();
      vi.mocked(loginUser).mockRejectedValue({
        response: { data: { error_description: "Invalid username or password" } },
      });
      renderPage();

      await user.type(getUsernameInput(), "jo");
      await user.type(getPasswordInput(), "wrong");
      await user.click(screen.getByRole("button", { name: "Log in" }));

      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith("Sign in failed", {
          description: "Invalid username or password",
        }),
      );
    });

    it("falls back to a generic credentials message when the login error has no description", async () => {
      const user = userEvent.setup();
      vi.mocked(loginUser).mockRejectedValue(new Error("network down"));
      renderPage();

      await user.type(getUsernameInput(), "jo");
      await user.type(getPasswordInput(), "wrong");
      await user.click(screen.getByRole("button", { name: "Log in" }));

      await vi.waitFor(() =>
        expect(toast.error).toHaveBeenCalledWith("Sign in failed", {
          description: "Check your credentials and try again.",
        }),
      );
    });

    it("shows a loading label and disables the submit button while the request is in flight", async () => {
      const user = userEvent.setup();
      let resolveLogin!: (value: unknown) => void;
      vi.mocked(loginUser).mockReturnValue(
        new Promise((resolve) => {
          resolveLogin = resolve;
        }) as never,
      );
      renderPage();

      await user.type(getUsernameInput(), "jo");
      await user.type(getPasswordInput(), "secret");
      await user.click(screen.getByRole("button", { name: "Log in" }));

      expect(screen.getByRole("button", { name: "Logging in..." })).toBeDisabled();

      resolveLogin({
        access_token: "at",
        UserRequest: { uuid: "u1", tenantId: "tenant-1", roles: [] },
      });
      await vi.waitFor(() => expect(toast.success).toHaveBeenCalled());
    });
  });
  describe("mobile number tab", () => {
    it("shows Username and Mobile number tabs, with the username form active by default", () => {
      renderPage();

      expect(screen.getByRole("tab", { name: "Username" })).toHaveAttribute("aria-selected", "true");
      expect(screen.getByRole("tab", { name: "Mobile number" })).toHaveAttribute(
        "aria-selected",
        "false",
      );
      expect(getUsernameInput()).toBeInTheDocument();
    });

    it("hides the tabs when EMPLOYEE_OTP_LOGIN_ENABLED is false", () => {
      window.globalConfigs = {
        getConfig: (key: string) => (key === "EMPLOYEE_OTP_LOGIN_ENABLED" ? false : undefined),
      };
      renderPage();

      expect(screen.queryByRole("tab")).not.toBeInTheDocument();
      expect(getUsernameInput()).toBeInTheDocument();
    });

    it("runs the shared post-login steps when OTP login authenticates", async () => {
      const user = userEvent.setup();
      vi.mocked(hydrateEmployeeJurisdictions).mockResolvedValue({
        hrmsUser: { code: "otp-user" } as never,
        boundaries: { district: "D2" } as never,
      });
      renderPage();

      await user.click(screen.getByRole("tab", { name: "Mobile number" }));
      await user.click(screen.getByRole("button", { name: "mock otp login" }));

      await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Signed in successfully"));
      expect(loginUser).not.toHaveBeenCalled();
      expect(useAuthStore.getState().accessToken).toBe("otp-access-token");
      expect(useAuthStore.getState().employeeTenantId).toBe("tenant-2");
      expect(useJurisdictionStore.getState().boundaries).toEqual({ district: "D2" });
      expect(mockNavigate).toHaveBeenCalledWith({ to: employeeHomePath() });
    });
  });
});
