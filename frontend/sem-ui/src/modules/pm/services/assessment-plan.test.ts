import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient } from "@/shared";
import { createAssessmentPlan, updateAssessmentPlan } from "./assessment-plan";

const post = vi.mocked(apiClient.post);

afterEach(() => {
  post.mockReset();
});

describe("assessment plan services", () => {
  it("creates a plan and returns the response as sent", async () => {
    const data = { plan: { id: "ap1" } };
    post.mockResolvedValue({ data });

    const result = await createAssessmentPlan({ plan: { name: "AP-1", projectId: "p1" } }, "token");

    expect(post).toHaveBeenCalledWith("/field-planner/assessment/v1/plan/_create", {
      RequestInfo: expect.anything(),
      plan: { name: "AP-1", projectId: "p1" },
    });
    expect(result).toBe(data);
  });

  it("updates a plan with its assessors and returns the response as sent", async () => {
    const data = { plan: { id: "ap1", status: "ACTIVE" } };
    post.mockResolvedValue({ data });
    const assessors = [{ role: "ENUMERATOR", userId: "u8" }];

    const result = await updateAssessmentPlan({ plan: { id: "ap1", status: "ACTIVE" }, assessors }, "token");

    expect(post).toHaveBeenCalledWith("/field-planner/assessment/v1/plan/_update", {
      RequestInfo: expect.anything(),
      plan: { id: "ap1", status: "ACTIVE" },
      assessors,
    });
    expect(result).toBe(data);
  });
});
