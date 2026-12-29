import { describe, expect, it } from "vitest";
import { IM_ROLES } from "@/modules/im/utils/access";
import { getRegisteredModules } from "./module-registry";
import { enabledModules, getModuleNavItems, getModuleOverviews, rootRoute } from "./modules";

// modules.ts's own job (composition/wiring), not the route-building logic
// inside each module's createXModule/createXRoutes, which is covered by
// core/im's own routes.test.tsx and index.test.ts files.
describe("enabledModules", () => {
  it("assembles core, im, org and fa modules, in that order", () => {
    expect(enabledModules.map((module) => module.id)).toEqual(["core", "im", "org", "fa"]);
  });

  it("gives each module the order its own factory defines (core=0, im=1, org=3, fa=4)", () => {
    expect(enabledModules.map((module) => module.order)).toEqual([0, 1, 3, 4]);
  });

  it.each(["im", "org", "fa"])("wires core's employeeLayoutRoute as the parent for %s's own parent route", (id) => {
    const module = enabledModules.find((entry) => entry.id === id)!;

    expect((module.routes[0].options as { getParentRoute?: () => { options?: { id?: string } } })
      .getParentRoute?.().options?.id).toBe("employee-layout");
  });

  it("attaches core's top-level routes directly to the shared rootRoute instance", () => {
    const core = enabledModules.find((module) => module.id === "core")!;
    // core.routes[0] is indexRoute and core.routes[5] is employeeLayoutRoute
    // (see createCoreRoutes's return order) — both parent directly off
    // rootRoute, unlike the employee-area routes nested under
    // employeeLayoutRoute.
    for (const route of [core.routes[0], core.routes[5]]) {
      const getParentRoute = (route.options as { getParentRoute?: () => unknown }).getParentRoute;
      expect(getParentRoute?.()).toBe(rootRoute);
    }
  });
});

describe("module registration", () => {
  it("registers enabledModules with module-registry as the single source of truth", () => {
    expect(getRegisteredModules()).toBe(enabledModules);
  });

  it("re-exports getModuleNavItems and getModuleOverviews backed by the registered modules", () => {
    expect(getModuleNavItems([{ code: IM_ROLES[0] }])).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: "im-inbox" })]),
    );
    expect(getModuleOverviews().kpis.map((entry) => entry.moduleId)).toEqual(["im", "org", "fa"]);
  });
});
