import type { ComponentType } from "react";
import { createRootRoute } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CORE_ROUTES } from "./constants/routes";
import { ChangePasswordPage } from "./pages/employee/ChangePasswordPage";
import { ForgotPasswordPage } from "./pages/employee/ForgotPasswordPage";
import { HomePage } from "./pages/employee/HomePage";
import { LoginPage } from "./pages/employee/LoginPage";
import { ProfilePage } from "./pages/employee/ProfilePage";

// AppShell's own conditional logic (sidebar, nav, logout) is covered in
// layout/AppShell.test.tsx — here we only need to confirm the layout route
// renders it, so it's stubbed out.
vi.mock("./layout/AppShell", () => ({ AppShell: () => <div data-testid="app-shell-stub" /> }));

// MH2-10: the flag check itself is covered in utils/password-change-required.test.ts.
vi.mock("./utils/password-change-required", () => ({
  checkPasswordChangeRequired: vi.fn(() => Promise.resolve(false)),
}));

import { useAuthStore } from "@/shared";
import { ForcedChangePasswordPage } from "./pages/employee/ForcedChangePasswordPage";
import { createCoreRoutes } from "./routes";
import { checkPasswordChangeRequired } from "./utils/password-change-required";

const rootRoute = createRootRoute();
const { routes, navItems, employeeLayoutRoute } = createCoreRoutes(rootRoute);
const [
  indexRoute,
  contextRootRoute,
  employeeLoginRoute,
  employeeForgotPasswordRoute,
  employeeChangePasswordRoute,
  employeeLayoutRouteFromArray,
  employeeHomeRoute,
  employeeProfileRoute,
] = routes;
// Appended last so the positions above stay as they were.
const employeeForcedChangePasswordRoute = routes[routes.length - 1];
const employeeForcedChangePasswordPath = `/sem-ui${CORE_ROUTES.employeeForcedChangePassword}`;

const basePath = "sem-ui";
const employeeHomePath = `/${basePath}${CORE_ROUTES.employeeHome}`;
const employeeLoginPath = `/${basePath}${CORE_ROUTES.employeeLogin}`;
const employeeForgotPasswordPath = `/${basePath}${CORE_ROUTES.employeeForgotPassword}`;
const employeeChangePasswordPath = `/${basePath}${CORE_ROUTES.employeeChangePassword}`;
const employeeProfilePath = `/${basePath}${CORE_ROUTES.employeeProfile}`;

// The routes array's inferred element type is a union across all eight route
// variants, so TS won't narrow `.options.path` per-element without a cast.
function pathOf(route: (typeof routes)[number]): string | undefined {
  return (route.options as { path?: string }).path;
}

function captureRedirect(fn: () => unknown): { options?: { to?: string; search?: unknown } } {
  try {
    fn();
    throw new Error("expected a redirect to be thrown");
  } catch (thrown) {
    return thrown as { options?: { to?: string; search?: unknown } };
  }
}

async function captureAsyncRedirect(
  fn: () => unknown,
): Promise<{ options?: { to?: string; replace?: boolean } }> {
  try {
    await fn();
  } catch (thrown) {
    return thrown as { options?: { to?: string; replace?: boolean } };
  }
  throw new Error("expected a redirect to be thrown");
}

beforeEach(() => {
  vi.mocked(checkPasswordChangeRequired).mockReset().mockResolvedValue(false);
  useAuthStore.setState({
    accessToken: null,
    refreshToken: null,
    user: null,
    employeeTenantId: null,
    isAuthenticated: false,
  });
});

describe("createCoreRoutes", () => {
  it("builds every route's path from CORE_ROUTES", () => {
    expect(pathOf(indexRoute)).toBe("/");
    expect(pathOf(contextRootRoute)).toBe(`/${basePath}`);
    expect(pathOf(employeeLoginRoute)).toBe(employeeLoginPath);
    expect(pathOf(employeeForgotPasswordRoute)).toBe(employeeForgotPasswordPath);
    expect(pathOf(employeeChangePasswordRoute)).toBe(employeeChangePasswordPath);
    expect(pathOf(employeeHomeRoute)).toBe(employeeHomePath);
    expect(pathOf(employeeProfileRoute)).toBe(employeeProfilePath);
  });

  it("returns an empty navItems list and exposes employeeLayoutRoute — core owns the shell, not a nav surface, by design", () => {
    expect(navItems).toEqual([]);
    expect(employeeLayoutRoute).toBe(employeeLayoutRouteFromArray);
  });

  describe("indexRoute", () => {
    it("always redirects to the employee home path", () => {
      const redirected = captureRedirect(() => (indexRoute.options.beforeLoad as () => void)());
      expect(redirected.options?.to).toBe(employeeHomePath);
    });
  });

  describe("contextRootRoute", () => {
    it("always redirects to the employee home path", () => {
      const redirected = captureRedirect(() => (contextRootRoute.options.beforeLoad as () => void)());
      expect(redirected.options?.to).toBe(employeeHomePath);
    });
  });

  describe("employeeLoginRoute", () => {
    it("assigns LoginPage as its component", () => {
      expect(employeeLoginRoute.options.component).toBe(LoginPage);
    });

    it("parses known string search params and drops anything else", () => {
      const validateSearch = employeeLoginRoute.options.validateSearch as (
        search: Record<string, unknown>,
      ) => unknown;

      expect(
        validateSearch({ from: "/x", username: "bob", tenantId: "t1", facilityId: "f1", extra: "ignored" }),
      ).toEqual({ from: "/x", username: "bob", tenantId: "t1", facilityId: "f1" });
    });

    it("returns undefined for search params that are missing or not strings", () => {
      const validateSearch = employeeLoginRoute.options.validateSearch as (
        search: Record<string, unknown>,
      ) => unknown;

      expect(validateSearch({ tenantId: 123 })).toEqual({
        from: undefined,
        username: undefined,
        tenantId: undefined,
        facilityId: undefined,
      });
    });

    it("redirects to the employee home path when already authenticated", () => {
      useAuthStore.setState({ isAuthenticated: true });

      const redirected = captureRedirect(() =>
        (employeeLoginRoute.options.beforeLoad as () => void)(),
      );
      expect(redirected.options?.to).toBe(employeeHomePath);
    });

    it("does not redirect when not authenticated", () => {
      useAuthStore.setState({ isAuthenticated: false });

      expect(() => (employeeLoginRoute.options.beforeLoad as () => void)()).not.toThrow();
    });
  });

  describe("employeeForgotPasswordRoute", () => {
    it("assigns ForgotPasswordPage as its component", () => {
      expect(employeeForgotPasswordRoute.options.component).toBe(ForgotPasswordPage);
    });

    it("redirects to the employee home path when already authenticated", () => {
      useAuthStore.setState({ isAuthenticated: true });

      const redirected = captureRedirect(() =>
        (employeeForgotPasswordRoute.options.beforeLoad as () => void)(),
      );
      expect(redirected.options?.to).toBe(employeeHomePath);
    });

    it("does not redirect when not authenticated", () => {
      useAuthStore.setState({ isAuthenticated: false });

      expect(() => (employeeForgotPasswordRoute.options.beforeLoad as () => void)()).not.toThrow();
    });
  });

  describe("employeeChangePasswordRoute", () => {
    it("assigns ChangePasswordPage as its component", () => {
      expect(employeeChangePasswordRoute.options.component).toBe(ChangePasswordPage);
    });

    it("coerces a numeric mobileNumber search param to a string", () => {
      const validateSearch = employeeChangePasswordRoute.options.validateSearch as (
        search: Record<string, unknown>,
      ) => unknown;

      expect(validateSearch({ mobileNumber: 9876543210 })).toEqual({ mobileNumber: "9876543210" });
      expect(validateSearch({ mobileNumber: "9876543210" })).toEqual({ mobileNumber: "9876543210" });
    });

    it("returns undefined mobileNumber when it's missing or the wrong type", () => {
      const validateSearch = employeeChangePasswordRoute.options.validateSearch as (
        search: Record<string, unknown>,
      ) => unknown;

      expect(validateSearch({})).toEqual({ mobileNumber: undefined });
      expect(validateSearch({ mobileNumber: true })).toEqual({ mobileNumber: undefined });
    });

    it("redirects to the employee home path when already authenticated, regardless of search", () => {
      useAuthStore.setState({ isAuthenticated: true });
      const beforeLoad = employeeChangePasswordRoute.options.beforeLoad as (args: {
        search: { mobileNumber?: string };
      }) => void;

      const redirected = captureRedirect(() => beforeLoad({ search: { mobileNumber: "123" } }));
      expect(redirected.options?.to).toBe(employeeHomePath);
    });

    it("redirects to the forgot-password path when not authenticated and mobileNumber is missing", () => {
      useAuthStore.setState({ isAuthenticated: false });
      const beforeLoad = employeeChangePasswordRoute.options.beforeLoad as (args: {
        search: { mobileNumber?: string };
      }) => void;

      const redirected = captureRedirect(() => beforeLoad({ search: {} }));
      expect(redirected.options?.to).toBe(employeeForgotPasswordPath);
    });

    it("does not redirect when not authenticated and mobileNumber is present", () => {
      useAuthStore.setState({ isAuthenticated: false });
      const beforeLoad = employeeChangePasswordRoute.options.beforeLoad as (args: {
        search: { mobileNumber?: string };
      }) => void;

      expect(() => beforeLoad({ search: { mobileNumber: "9876543210" } })).not.toThrow();
    });
  });

  describe("employeeLayoutRoute", () => {
    it("redirects to the login path with the current location as `from` when not authenticated", () => {
      useAuthStore.setState({ isAuthenticated: false });
      const beforeLoad = employeeLayoutRoute.options.beforeLoad as (args: {
        location: { href: string };
      }) => void;

      const redirected = captureRedirect(() =>
        beforeLoad({ location: { href: `${employeeProfilePath}?x=1` } }),
      );
      expect(redirected.options?.to).toBe(employeeLoginPath);
      expect(redirected.options?.search).toEqual({ from: `${employeeProfilePath}?x=1` });
    });

    it("does not redirect when authenticated", () => {
      useAuthStore.setState({ isAuthenticated: true });
      const beforeLoad = employeeLayoutRoute.options.beforeLoad as (args: {
        location: { href: string };
      }) => void;

      expect(() => beforeLoad({ location: { href: employeeHomePath } })).not.toThrow();
    });

    it("sends a signed-in user who must change their password to the forced change screen (MH2-10)", async () => {
      useAuthStore.setState({ isAuthenticated: true });
      vi.mocked(checkPasswordChangeRequired).mockResolvedValue(true);
      const beforeLoad = employeeLayoutRoute.options.beforeLoad as (args: {
        location: { href: string };
      }) => unknown;

      const redirected = await captureAsyncRedirect(() =>
        beforeLoad({ location: { href: employeeProfilePath } }),
      );
      expect(redirected.options?.to).toBe(employeeForcedChangePasswordPath);
      expect(redirected.options?.replace).toBe(true);
    });

    it("lets the page load when no password change is required", async () => {
      useAuthStore.setState({ isAuthenticated: true });
      const beforeLoad = employeeLayoutRoute.options.beforeLoad as (args: {
        location: { href: string };
      }) => unknown;

      await expect(beforeLoad({ location: { href: employeeHomePath } })).resolves.toBeUndefined();
    });

    it("renders AppShell as its component", () => {
      const LayoutComponent = employeeLayoutRoute.options.component as ComponentType;

      render(<LayoutComponent />);

      expect(screen.getByTestId("app-shell-stub")).toBeInTheDocument();
    });
  });

  describe("employeeForcedChangePasswordRoute (MH2-10)", () => {
    const beforeLoad = () => (employeeForcedChangePasswordRoute.options.beforeLoad as () => unknown)();

    it("sits outside the app shell, at the forced change path", () => {
      expect(pathOf(employeeForcedChangePasswordRoute)).toBe(employeeForcedChangePasswordPath);
      expect(employeeForcedChangePasswordRoute.options.component).toBe(ForcedChangePasswordPage);
    });

    it("redirects to login when not signed in", async () => {
      const redirected = await captureAsyncRedirect(beforeLoad);
      expect(redirected.options?.to).toBe(employeeLoginPath);
      expect(checkPasswordChangeRequired).not.toHaveBeenCalled();
    });

    it("redirects home when no password change is required", async () => {
      useAuthStore.setState({ isAuthenticated: true });
      const redirected = await captureAsyncRedirect(beforeLoad);
      expect(redirected.options?.to).toBe(employeeHomePath);
    });

    it("loads when a password change is required", async () => {
      useAuthStore.setState({ isAuthenticated: true });
      vi.mocked(checkPasswordChangeRequired).mockResolvedValue(true);
      await expect(beforeLoad()).resolves.toBeUndefined();
    });
  });

  describe("employeeHomeRoute", () => {
    it("assigns HomePage as its component", () => {
      expect(employeeHomeRoute.options.component).toBe(HomePage);
    });
  });

  describe("employeeProfileRoute", () => {
    it("assigns ProfilePage as its component", () => {
      expect(employeeProfileRoute.options.component).toBe(ProfilePage);
    });
  });
});
