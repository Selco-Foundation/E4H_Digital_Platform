import type { ComponentType } from "react";
import { createRootRoute, isNotFound } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ImKpis, ImOverviewActions, ImOverviewBanner } from "./components/ImOverview";
import { IM_ROUTES } from "./constants/routes";
import { createImModule, createImRoutes } from "./routes";
import { IM_ROLES, MOBILE_CHANGE_REVIEWER_ROLES } from "./utils/access";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return {
    ...actual,
    useModuleI18n: vi.fn(),
    useTranslate: () => ({ t: (key: string) => key }),
  };
});

import { employeeHomePath, useAuthStore, useModuleI18n } from "@/shared";

const rootRoute = createRootRoute();
const { routes, navItems } = createImRoutes(rootRoute, rootRoute);
const [imParentRoute, imIndexRoute, inboxRoute, createIncidentRoute, complaintDetailsRoute, mobileChangeRequestsRoute] =
  routes;

const imRootPath = `/sem-ui${IM_ROUTES.imRoot}`;
const inboxPath = `/sem-ui${IM_ROUTES.inbox}`;
const createPath = `/sem-ui${IM_ROUTES.createIncident}`;
const complaintDetailsPath = `/sem-ui${IM_ROUTES.complaintDetails}/$incidentId/$tenantId`;
const mobileChangeRequestsPath = `/sem-ui${IM_ROUTES.mobileChangeRequests}`;

function pathOf(route: (typeof routes)[number]): string | undefined {
  return (route.options as { path?: string }).path;
}

function captureRedirect(fn: () => unknown): { options?: { to?: string } } {
  try {
    fn();
    throw new Error("expected a redirect to be thrown");
  } catch (thrown) {
    return thrown as { options?: { to?: string } };
  }
}

function captureNotFound(fn: () => unknown): unknown {
  try {
    fn();
    throw new Error("expected notFound() to be thrown");
  } catch (thrown) {
    return thrown;
  }
}

type BeforeLoad = (ctx: { location: { pathname: string } }) => void;

describe("createImRoutes", () => {
  it("builds the im-root, inbox, create-incident, and complaint-details paths", () => {
    expect(pathOf(imIndexRoute)).toBe(imRootPath);
    expect(pathOf(inboxRoute)).toBe(inboxPath);
    expect(pathOf(createIncidentRoute)).toBe(createPath);
    expect(pathOf(complaintDetailsRoute)).toBe(complaintDetailsPath);
    expect(pathOf(mobileChangeRequestsRoute)).toBe(mobileChangeRequestsPath);
  });

  describe("mobileChangeRequestsRoute.beforeLoad", () => {
    const beforeLoad = () => (mobileChangeRequestsRoute.options.beforeLoad as () => void)();

    it("redirects to Overview when the signed-in user is not a CRM", () => {
      useAuthStore.setState({ user: { roles: [{ code: "COMPLAINANT" }] } });

      expect(captureRedirect(beforeLoad).options?.to).toBe(employeeHomePath());

      useAuthStore.setState({ user: null });
    });

    it("lets a CRM through", () => {
      useAuthStore.setState({ user: { roles: [{ code: "COMPLAINT_ASSESSOR" }] } });

      expect(beforeLoad).not.toThrow();

      useAuthStore.setState({ user: null });
    });
  });

  describe("imIndexRoute", () => {
    it("redirects to the inbox path for an exact match", () => {
      const redirected = captureRedirect(() =>
        (imIndexRoute.options.beforeLoad as BeforeLoad)({ location: { pathname: imRootPath } }),
      );
      expect(redirected.options?.to).toBe(inboxPath);
    });

    it("falls through to not-found instead of redirecting for an unmatched sub-path", () => {
      const thrown = captureNotFound(() =>
        (imIndexRoute.options.beforeLoad as BeforeLoad)({
          location: { pathname: `${imRootPath}/does-not-exist` },
        }),
      );
      expect(isNotFound(thrown)).toBe(true);
    });
  });

  describe("imParentRoute.beforeLoad", () => {
    it("redirects to Overview when the signed-in user lacks IM access", () => {
      useAuthStore.setState({ user: { roles: [{ code: "OTHER" }] } });

      const redirected = captureRedirect(() => (imParentRoute.options.beforeLoad as () => void)());

      expect(redirected.options?.to).toBe(employeeHomePath());

      useAuthStore.setState({ user: null });
    });

    it("does not redirect a user with IM access", () => {
      useAuthStore.setState({ user: { roles: [{ code: IM_ROLES[0] }] } });

      expect(() => (imParentRoute.options.beforeLoad as () => void)()).not.toThrow();

      useAuthStore.setState({ user: null });
    });
  });

  describe("inboxRoute validateSearch", () => {
    const validateSearch = inboxRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => {
      filter?: unknown;
      pageOffset: number;
      pageSize: number;
      nearing?: string;
    };

    it("defaults pageOffset, pageSize, filter, and nearing when absent", () => {
      expect(validateSearch({})).toEqual({
        filter: undefined,
        pageOffset: 0,
        pageSize: 10,
        nearing: undefined,
      });
    });

    it("passes through an object filter as-is", () => {
      const filter = { status: ["OPEN"] };
      expect(validateSearch({ filter }).filter).toEqual(filter);
    });

    it("drops a non-object filter", () => {
      expect(validateSearch({ filter: "not-an-object" }).filter).toBeUndefined();
    });

    it("coerces pageOffset and pageSize to finite numbers, falling back on invalid input", () => {
      expect(validateSearch({ pageOffset: "5", pageSize: "20" })).toMatchObject({
        pageOffset: 5,
        pageSize: 20,
      });
      expect(validateSearch({ pageOffset: "not-a-number", pageSize: NaN })).toMatchObject({
        pageOffset: 0,
        pageSize: 10,
      });
    });

    it("stringifies a defined nearing value and leaves it undefined otherwise", () => {
      expect(validateSearch({ nearing: 1 }).nearing).toBe("1");
      expect(validateSearch({ nearing: null }).nearing).toBeUndefined();
      expect(validateSearch({ nearing: undefined }).nearing).toBeUndefined();
    });
  });

  describe("navItems", () => {
    it("builds the inbox nav item for IM_ROLES and the mobile change requests item for CRM only", () => {
      expect(navItems).toEqual([
        expect.objectContaining({
          id: "im-inbox",
          label: "Inbox",
          labelKey: "ES_IM_INBOX",
          to: inboxPath,
          matchPrefixes: [`/sem-ui${IM_ROUTES.complaintDetails}`],
          roles: [...IM_ROLES],
        }),
        expect.objectContaining({
          id: "im-mobile-change-requests",
          labelKey: "MOBILE_CHANGE_CRM_LINK",
          to: mobileChangeRequestsPath,
          roles: [...MOBILE_CHANGE_REVIEWER_ROLES],
        }),
      ]);
    });
  });
});

describe("ImModuleWrapper", () => {
  const ImModuleWrapper = imParentRoute.options.component as ComponentType;

  it("renders the loading state while module translations are loading", () => {
    vi.mocked(useModuleI18n).mockReturnValue({ isLoading: true });

    render(<ImModuleWrapper />);

    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("attempts to render an Outlet once loading finishes", () => {
    vi.mocked(useModuleI18n).mockReturnValue({ isLoading: false });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<ImModuleWrapper />)).toThrow();

    consoleError.mockRestore();
  });

  it("does not render the loading text once loading finishes", () => {
    vi.mocked(useModuleI18n).mockReturnValue({ isLoading: false });
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    try {
      render(<ImModuleWrapper />);
    } catch {
      // Outlet throws outside a router provider; see test above.
    }
    expect(screen.queryByText("Loading...")).not.toBeInTheDocument();

    consoleError.mockRestore();
  });
});

describe("createImModule", () => {
  const imModule = createImModule(rootRoute, rootRoute);

  it("returns the im module id, order, and overview slots", () => {
    expect(imModule.id).toBe("im");
    expect(imModule.order).toBe(1);
    expect(imModule.overview).toEqual({
      kpis: ImKpis,
      banner: ImOverviewBanner,
      actions: ImOverviewActions,
    });
  });

  it("delegates routes and navItems to createImRoutes", () => {
    expect(imModule.routes).toHaveLength(routes.length);
    expect(imModule.routes.map((route) => pathOf(route))).toEqual(routes.map((route) => pathOf(route)));
    expect(imModule.navItems).toEqual(navItems);
  });
});
