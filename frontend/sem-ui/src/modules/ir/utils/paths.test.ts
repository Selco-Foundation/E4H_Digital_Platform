import { describe, expect, it } from "vitest";
import { irActivitiesPath, irActivityReviewPath, irInstallationPlansPath } from "./paths";

describe("ir paths", () => {
  it("nests the worklist and review pages under the plan list", () => {
    expect(irInstallationPlansPath()).toBe("/sem-ui/employee/ir/installation-plans");
    expect(irActivitiesPath("plan-1")).toBe("/sem-ui/employee/ir/installation-plans/plan-1/activities");
    expect(irActivityReviewPath("plan-1", "af-1")).toBe(
      "/sem-ui/employee/ir/installation-plans/plan-1/activities/af-1/review",
    );
  });
});
