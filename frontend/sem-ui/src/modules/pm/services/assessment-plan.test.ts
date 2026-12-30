import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient } from "@/shared";
import {
  createAssessmentPlan,
  fetchAssessmentPlanDetail,
  markAssessmentPlanComplete,
  updateAssessmentPlan,
} from "./assessment-plan";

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

  it("reads one plan's detail and returns the response as sent", async () => {
    const data = { plan: { id: "ap1", metrics: { eligible: 2 } } };
    post.mockResolvedValue({ data });

    const result = await fetchAssessmentPlanDetail("ap1", "token");

    expect(post).toHaveBeenCalledWith("/field-planner/assessment/v1/plan/_detail", {
      RequestInfo: expect.anything(),
      planId: "ap1",
    });
    expect(result).toBe(data);
  });

  it("marks a plan complete with its tenant", async () => {
    const data = { plan: { id: "ap1", status: "CLOSED" } };
    post.mockResolvedValue({ data });

    const result = await markAssessmentPlanComplete("ap1", "in", "token");

    expect(post).toHaveBeenCalledWith("/field-planner/assessment/v1/plan/_mark-complete", {
      RequestInfo: expect.anything(),
      planId: "ap1",
      tenantId: "in",
    });
    expect(result).toBe(data);
  });
});
