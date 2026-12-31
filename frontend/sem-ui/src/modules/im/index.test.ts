import { describe, expect, it } from "vitest";
import {
  ImKpis as OriginalImKpis,
  ImOverviewActions as OriginalImOverviewActions,
  ImOverviewBanner as OriginalImOverviewBanner,
} from "./components/ImOverview";
import { IM_ROUTES as OriginalImRoutes } from "./constants/routes";
import { createImModule as originalCreateImModule, createImRoutes as originalCreateImRoutes } from "./routes";
import {
  createImModule,
  createImRoutes,
  IM_ROUTES,
  ImKpis,
  ImOverviewActions,
  ImOverviewBanner,
} from "./index";

describe("im module barrel exports", () => {
  it("re-exports ImKpis, ImOverviewActions and ImOverviewBanner from components/ImOverview", () => {
    expect(ImKpis).toBeDefined();
    expect(ImKpis).toBe(OriginalImKpis);
    expect(ImOverviewActions).toBeDefined();
    expect(ImOverviewActions).toBe(OriginalImOverviewActions);
    expect(ImOverviewBanner).toBeDefined();
    expect(ImOverviewBanner).toBe(OriginalImOverviewBanner);
  });

  it("re-exports createImModule and createImRoutes from ./routes", () => {
    expect(createImModule).toBeDefined();
    expect(createImModule).toBe(originalCreateImModule);
    expect(createImRoutes).toBeDefined();
    expect(createImRoutes).toBe(originalCreateImRoutes);
  });

  it("re-exports IM_ROUTES from ./constants/routes", () => {
    expect(IM_ROUTES).toBeDefined();
    expect(IM_ROUTES).toBe(OriginalImRoutes);
  });
});
