import { contextPath, employeeHomePath, useAuthStore } from "@/shared";
import { createRoute, redirect } from "@tanstack/react-router";
import type { AnyRoute } from "@tanstack/react-router";
import { AppShell } from "./layout/AppShell";
import { LoginPage } from "./pages/employee/LoginPage";
import { HomePage } from "./pages/employee/HomePage";
import { ForgotPasswordPage } from "./pages/employee/ForgotPasswordPage";
import { ChangePasswordPage } from "./pages/employee/ChangePasswordPage";
import { ProfilePage } from "./pages/employee/ProfilePage";
import { HelpPage } from "./pages/employee/HelpPage";
import { ForcedChangePasswordPage } from "./pages/employee/ForcedChangePasswordPage";
import { CORE_ROUTES } from "./constants/routes";
import { checkPasswordChangeRequired } from "./utils/password-change-required";

/**
 * MH2-10: while the backend says the signed-in user must change their password, send them to the
 * forced change screen. Gating the route, not hiding the navigation, means a typed URL, Back or a
 * refresh cannot get around it.
 */
async function redirectIfPasswordChangeRequired(forcedChangePasswordPath: string) {
  if (await checkPasswordChangeRequired()) {
    throw redirect({ to: forcedChangePasswordPath, replace: true });
  }
}

export interface LoginRouteSearch {
  from?: string;
  username?: string;
  tenantId?: string;
  facilityId?: string;
}

export function createCoreRoutes(rootRoute: AnyRoute) {
  const basePath = contextPath();
  const employeeHome = `/${basePath}${CORE_ROUTES.employeeHome}`;
  const employeeLogin = `/${basePath}${CORE_ROUTES.employeeLogin}`;
  const employeeForgotPassword = `/${basePath}${CORE_ROUTES.employeeForgotPassword}`;
  const employeeChangePassword = `/${basePath}${CORE_ROUTES.employeeChangePassword}`;
  const employeeForcedChangePassword = `/${basePath}${CORE_ROUTES.employeeForcedChangePassword}`;

  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    beforeLoad: () => {
      throw redirect({ to: employeeHome });
    },
  });

  const contextRootRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: `/${basePath}`,
    beforeLoad: () => {
      throw redirect({ to: employeeHome });
    },
  });

  const employeeLoginRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: employeeLogin,
    validateSearch: (search: Record<string, unknown>): LoginRouteSearch => ({
      from: typeof search.from === "string" ? search.from : undefined,
      username: typeof search.username === "string" ? search.username : undefined,
      tenantId: typeof search.tenantId === "string" ? search.tenantId : undefined,
      facilityId: typeof search.facilityId === "string" ? search.facilityId : undefined,
    }),
    beforeLoad: () => {
      if (useAuthStore.getState().isAuthenticated) {
        throw redirect({ to: employeeHome });
      }
    },
    component: LoginPage,
  });

  const employeeForgotPasswordRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: employeeForgotPassword,
    beforeLoad: () => {
      if (useAuthStore.getState().isAuthenticated) {
        throw redirect({ to: employeeHome });
      }
    },
    component: ForgotPasswordPage,
  });

  const employeeChangePasswordRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: employeeChangePassword,
    validateSearch: (search: Record<string, unknown>) => ({
      mobileNumber:
        typeof search.mobileNumber === "string" || typeof search.mobileNumber === "number"
          ? String(search.mobileNumber)
          : undefined,
    }),
    beforeLoad: ({ search }) => {
      if (useAuthStore.getState().isAuthenticated) {
        throw redirect({ to: employeeHome });
      }
      if (!search.mobileNumber) {
        throw redirect({ to: employeeForgotPassword });
      }
    },
    component: ChangePasswordPage,
  });

  const employeeLayoutRoute = createRoute({
    getParentRoute: () => rootRoute,
    id: "employee-layout",
    beforeLoad: ({ location }) => {
      if (!useAuthStore.getState().isAuthenticated) {
        throw redirect({
          to: employeeLogin,
          search: {
            from: location.href,
          },
        });
      }
      // MH2-10: every signed-in page (core and every module's routes) sits under this layout.
      return redirectIfPasswordChangeRequired(employeeForcedChangePassword);
    },
    component: () => <AppShell />,
  });

  // MH2-10: outside the app shell, like login, so there is no navigation to leave by.
  const employeeForcedChangePasswordRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: employeeForcedChangePassword,
    beforeLoad: async () => {
      if (!useAuthStore.getState().isAuthenticated) {
        throw redirect({ to: employeeLogin });
      }
      // Not flagged (or the flag is cleared): nothing to change here.
      if (!(await checkPasswordChangeRequired())) {
        throw redirect({ to: employeeHome });
      }
    },
    component: ForcedChangePasswordPage,
  });

  const employeeHomeRoute = createRoute({
    getParentRoute: () => employeeLayoutRoute,
    path: employeeHome,
    component: HomePage,
  });

  const employeeProfile = `/${basePath}${CORE_ROUTES.employeeProfile}`;
  const employeeProfileRoute = createRoute({
    getParentRoute: () => employeeLayoutRoute,
    path: employeeProfile,
    component: ProfilePage,
  });

  const employeeHelp = `/${basePath}${CORE_ROUTES.employeeHelp}`;
  const employeeHelpRoute = createRoute({
    getParentRoute: () => employeeLayoutRoute,
    path: employeeHelp,
    component: HelpPage,
  });

  return {
    routes: [
      indexRoute,
      contextRootRoute,
      employeeLoginRoute,
      employeeForgotPasswordRoute,
      employeeChangePasswordRoute,
      employeeLayoutRoute,
      employeeHomeRoute,
      employeeProfileRoute,
      employeeHelpRoute,
      employeeForcedChangePasswordRoute,
    ],
    navItems: [],
    employeeLayoutRoute,
  };
}
