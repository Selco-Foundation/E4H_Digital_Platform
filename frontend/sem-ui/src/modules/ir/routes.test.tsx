import { createRootRoute, isNotFound } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IrKpis } from "./components/IrOverview";
import { IR_ROUTES } from "./constants/routes";
import {
  createIrModule,
  createIrRoutes,
  IrModuleWrapper,
  type InstallationPlansRouteSearch,
  type ReviewFacilitiesRouteSearch,
} from "./routes";
import { IR_ROLES } from "./utils/access";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useModuleI18n: vi.fn(),
}));

import { employeeHomePath, useAuthStore, useModuleI18n } from "@/shared";

const initialAuth = useAuthStore.getState();
const rootRoute = createRootRoute();
const { routes, navItems } = createIrRoutes(rootRoute, rootRoute);
const [irParentRoute, irIndexRoute, installationPlansRoute, reviewFacilitiesRoute, facilityReviewRoute] = routes;

const irRootPath = `/sem-ui${IR_ROUTES.irRoot}`;
const installationPlansPath = `/sem-ui${IR_ROUTES.installationPlans}`;

type BeforeLoad = (ctx: { location: { pathname: string } }) => void;

function captureThrown(fn: () => unknown): unknown {
  try {
    fn();
  } catch (thrown) {
    return thrown;
  }
  throw new Error("expected the call to throw");
}

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("createIrRoutes", () => {
  it("builds the ir-root and installation-plans paths", () => {
    expect((irIndexRoute.options as { path?: string }).path).toBe(irRootPath);
    expect((installationPlansRoute.options as { path?: string }).path).toBe(installationPlansPath);
    expect((reviewFacilitiesRoute.options as { path?: string }).path).toBe(
      `${installationPlansPath}/$planId/activities`,
    );
    expect((facilityReviewRoute.options as { path?: string }).path).toBe(
      `${installationPlansPath}/$planId/activities/$activityId/review`,
    );
  });

  it("gates the subtree: redirects a user without the reviewer role to Overview", () => {
    useAuthStore.setState({ user: { roles: [{ code: "COMPLAINANT" }] } });

    const thrown = captureThrown(() => (irParentRoute.options.beforeLoad as () => void)()) as {
      options?: { to?: string };
    };

    expect(thrown.options?.to).toBe(employeeHomePath());
  });

  it("lets the reviewer through", () => {
    useAuthStore.setState({ user: { roles: [{ code: IR_ROLES[0] }] } });

    expect(() => (irParentRoute.options.beforeLoad as () => void)()).not.toThrow();
  });

  it("redirects the exact ir root to the plan list, and only that path", () => {
    const beforeLoad = irIndexRoute.options.beforeLoad as BeforeLoad;

    const redirected = captureThrown(() => beforeLoad({ location: { pathname: irRootPath } })) as {
      options?: { to?: string };
    };
    expect(redirected.options?.to).toBe(installationPlansPath);

    expect(isNotFound(captureThrown(() => beforeLoad({ location: { pathname: `${irRootPath}/nope` } })))).toBe(true);
  });

  it("reads the plan list's search and page from the URL with defaults", () => {
    const validateSearch = installationPlansRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => InstallationPlansRouteSearch;

    expect(validateSearch({})).toEqual({ search: undefined, pageOffset: 0 });
    expect(validateSearch({ search: 2027, pageOffset: "20", pageSize: "50" })).toEqual({
      search: "2027",
      pageOffset: 20,
    });
    expect(validateSearch({ search: "", pageOffset: "x" })).toEqual({ search: undefined, pageOffset: 0 });
  });

  it("reads the worklist's search, page and filters from the URL with defaults", () => {
    const validateSearch = reviewFacilitiesRoute.options.validateSearch as (
      search: Record<string, unknown>,
    ) => ReviewFacilitiesRouteSearch;

    expect(validateSearch({})).toEqual({
      search: undefined,
      pageOffset: 0,
      district: undefined,
      block: undefined,
      status: undefined,
    });
    expect(
      validateSearch({ search: 42, pageOffset: "10", district: ["D1", ""], block: [], status: ["SCHEDULED"] }),
    ).toEqual({ search: "42", pageOffset: 10, district: ["D1"], block: undefined, status: ["SCHEDULED"] });
    expect(validateSearch({ district: "D1" }).district).toBeUndefined();
  });

  it("adds one sidebar item for the reviewer", () => {
    expect(navItems).toEqual([
      expect.objectContaining({
        id: "ir-installation-plans",
        label: "Installation Plans",
        to: installationPlansPath,
        roles: [...IR_ROLES],
      }),
    ]);
  });
});

describe("createIrModule", () => {
  it("contributes the plans tile to the home page after im", () => {
    const module = createIrModule(rootRoute, rootRoute);

    expect(module.id).toBe("ir");
    expect(module.order).toBe(2);
    expect(module.overview).toEqual({ kpis: IrKpis });
  });
});

describe("IrModuleWrapper", () => {
  it("waits for the QC translations before rendering a page", () => {
    vi.mocked(useModuleI18n).mockReturnValue({ isLoading: true });

    render(<IrModuleWrapper />);

    expect(useModuleI18n).toHaveBeenCalledWith("qc");
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("renders the page outlet once they load", () => {
    vi.mocked(useModuleI18n).mockReturnValue({ isLoading: false });
    // <Outlet /> needs a mounted router, so reaching it shows up as a throw.
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => render(<IrModuleWrapper />)).toThrow();

    consoleError.mockRestore();
  });
});
