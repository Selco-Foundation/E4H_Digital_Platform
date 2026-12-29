import { createRootRoute, isNotFound } from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { employeeHomePath, useAuthStore } from "@/shared";
import { createOrgModule, createOrgRoutes } from "./routes";

const initialAuth = useAuthStore.getState();
const rootRoute = createRootRoute();
const { routes, navItems } = createOrgRoutes(rootRoute, rootRoute);
const [parentRoute, indexRoute, platformsRoute, vendorsRoute, detailRoute, myOrganisationRoute] = routes;
const ROOT = "/sem-ui/employee/org";

type BeforeLoad = (ctx: { location: { pathname: string } }) => void;

/** Where the route's guard sends this role, or undefined when it lets them in. */
function redirectFor(route: (typeof routes)[number], ...roles: string[]): string | undefined {
  useAuthStore.setState({ user: { roles: roles.map((code) => ({ code })) } });
  try {
    (route.options.beforeLoad as unknown as BeforeLoad)({ location: { pathname: ROOT } });
    return undefined;
  } catch (thrown) {
    return (thrown as { options?: { to?: string } }).options?.to;
  }
}

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("createOrgRoutes", () => {
  it("sends a user with no org role back to Overview", () => {
    expect(redirectFor(parentRoute, "COMPLAINANT")).toBe(employeeHomePath());
    expect(redirectFor(parentRoute, "ORG_ADMIN")).toBeUndefined();
  });

  it("opens the module on the list for a platform admin and on their own organisation for others", () => {
    expect(redirectFor(indexRoute, "ORG_PLATFORM_ADMIN")).toBe(`${ROOT}/platforms`);
    expect(redirectFor(indexRoute, "VENDOR_ADMIN")).toBe(`${ROOT}/my-organisation`);
    expect(redirectFor(indexRoute, "ORG_ADMIN", "ORG_PLATFORM_ADMIN")).toBe(`${ROOT}/platforms`);
  });

  it("leaves an unknown path under the module to the not-found handling", () => {
    let thrown: unknown;
    try {
      (indexRoute.options.beforeLoad as unknown as BeforeLoad)({ location: { pathname: `${ROOT}/nope` } });
    } catch (error) {
      thrown = error;
    }
    expect(isNotFound(thrown)).toBe(true);
  });

  it.each(["ORG_ADMIN", "VENDOR_ADMIN"])("keeps %s out of the lists and other organisations", (role) => {
    for (const route of [platformsRoute, vendorsRoute, detailRoute]) {
      expect(redirectFor(route, role)).toBe(employeeHomePath());
    }
    expect(redirectFor(myOrganisationRoute, role)).toBeUndefined();
  });

  it("lets a platform admin into the lists and any organisation", () => {
    for (const route of [platformsRoute, vendorsRoute, detailRoute]) {
      expect(redirectFor(route, "ORG_PLATFORM_ADMIN")).toBeUndefined();
    }
  });

  it.each([
    [["ORG_PLATFORM_ADMIN"], ["org-platforms", "org-vendors"]],
    [["ORG_ADMIN", "ORG_PLATFORM_ADMIN"], ["org-platforms", "org-vendors"]],
    [["VENDOR_ADMIN", "ORG_PLATFORM_ADMIN"], ["org-my-organisation"]],
    [["ORG_ADMIN"], ["org-my-organisation"]],
    [["VENDOR_ADMIN"], ["org-my-organisation"]],
    [["COMPLAINANT"], []],
  ])("shows %j the nav items %j", (codes, ids) => {
    const roles = codes.map((code) => ({ code }));
    expect(navItems.filter((item) => item.isVisible(roles)).map((item) => item.id)).toEqual(ids);
  });
});

describe("createOrgModule", () => {
  it("registers with home tiles", () => {
    const module = createOrgModule(rootRoute, rootRoute);
    expect(module).toEqual(expect.objectContaining({ id: "org", order: 3 }));
    expect(module.overview.kpis).toBeDefined();
  });
});
