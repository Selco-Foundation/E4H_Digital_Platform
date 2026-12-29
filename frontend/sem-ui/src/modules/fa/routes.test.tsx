import { createRootRoute, isNotFound } from "@tanstack/react-router";
import { afterEach, describe, expect, it } from "vitest";
import { employeeHomePath, useAuthStore } from "@/shared";
import { createFaModule, createFaRoutes } from "./routes";

const initialAuth = useAuthStore.getState();
const rootRoute = createRootRoute();
const { routes, navItems } = createFaRoutes(rootRoute, rootRoute);
const [parentRoute, indexRoute] = routes;
const ROOT = "/sem-ui/employee/fa";

type BeforeLoad = (ctx: { location: { pathname: string } }) => void;

function guard(route: (typeof routes)[number], pathname: string): unknown {
  try {
    (route.options.beforeLoad as unknown as BeforeLoad)({ location: { pathname } });
    return undefined;
  } catch (thrown) {
    return thrown;
  }
}
const redirectOf = (thrown: unknown) => (thrown as { options?: { to?: string } } | undefined)?.options?.to;

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("createFaRoutes", () => {
  it("lets only a Facility Admin in", () => {
    useAuthStore.setState({ user: { roles: [{ code: "ORG_ADMIN" }] } });
    expect(redirectOf(guard(parentRoute, ROOT))).toBe(employeeHomePath());
    useAuthStore.setState({ user: { roles: [{ code: "FACILITY_ADMIN" }] } });
    expect(guard(parentRoute, ROOT)).toBeUndefined();
  });

  it("opens on the facility list, and leaves unknown paths to the not-found handling", () => {
    expect(redirectOf(guard(indexRoute, ROOT))).toBe(`${ROOT}/facilities`);
    expect(isNotFound(guard(indexRoute, `${ROOT}/nope`))).toBe(true);
  });

  it("shows its nav item to Facility Admins", () => {
    expect(navItems).toEqual([
      expect.objectContaining({ id: "fa-facilities", to: `${ROOT}/facilities`, roles: ["FACILITY_ADMIN"] }),
    ]);
  });
});

describe("createFaModule", () => {
  it("registers with a home tile", () => {
    expect(createFaModule(rootRoute, rootRoute)).toEqual(expect.objectContaining({ id: "fa", order: 4 }));
  });
});
