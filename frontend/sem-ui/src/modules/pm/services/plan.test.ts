import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient } from "@/shared";
import { searchAmcPlans, searchAssessmentPlans, searchFieldPlans } from "./plan";

const post = vi.mocked(apiClient.post);

afterEach(() => {
  post.mockReset();
});

describe("plan services", () => {
  it("searches a project's field plans and returns the response as sent", async () => {
    const response = { FieldPlans: [{ id: "f1" }], TotalCount: 1 };
    post.mockResolvedValue({ data: response });

    const result = await searchFieldPlans({ tenantId: "in", projectIds: ["p1"] }, { limit: 10, offset: 20 }, "token");

    expect(post).toHaveBeenCalledWith(
      "/field-planner/v1/field-plans/_search",
      expect.objectContaining({ FieldPlans: { tenantId: "in", projectIds: ["p1"] } }),
      { params: { tenantId: "in", offset: 20, limit: 10 } },
    );
    expect(result).toBe(response);
  });

  it("searches a project's assessment plans by its one project id", async () => {
    const response = { plans: [{ id: "a1" }], pagination: { total: 1 } };
    post.mockResolvedValue({ data: response });

    const result = await searchAssessmentPlans({ tenantId: "in.ka", projectId: "p1" }, { limit: 10, offset: 0 }, "token");

    expect(post).toHaveBeenCalledWith(
      "/field-planner/assessment/v1/plan/_search",
      expect.objectContaining({ criteria: { tenantId: "in.ka", projectId: "p1" } }),
      { params: { offset: 0, limit: 10 } },
    );
    expect(result).toBe(response);
  });

  it("searches a project's AMC plans and returns the response as sent", async () => {
    const response = { AmcPlans: [{ id: "m1" }], TotalCount: 1 };
    post.mockResolvedValue({ data: response });

    const result = await searchAmcPlans({ tenantId: "in.ka", projectIds: ["p1"] }, { limit: 10, offset: 0 }, "token");

    expect(post).toHaveBeenCalledWith(
      "/asset-amc/v1/amc-plan/_search",
      expect.objectContaining({ searchCriteria: { tenantId: "in.ka", projectIds: ["p1"] } }),
      { params: { tenantId: "in.ka", offset: 0, limit: 10 } },
    );
    expect(result).toBe(response);
  });
});
