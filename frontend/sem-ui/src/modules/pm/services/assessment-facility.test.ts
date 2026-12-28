import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient } from "@/shared";
import { bulkUpdateFacilityDecisions, searchAssessmentFacilities } from "./assessment-facility";

const post = vi.mocked(apiClient.post);

afterEach(() => {
  post.mockReset();
});

describe("assessment facility services", () => {
  it("searches a plan's facilities with the filters, name and page, and returns the response as sent", async () => {
    const data = { facilities: [{ planFacilityId: "pf1" }], pagination: { total: 1 } };
    post.mockResolvedValue({ data });

    const result = await searchAssessmentFacilities(
      { planId: "ap1", filters: { phoneStatuses: ["QUALIFIED"] }, searchText: "PHC" },
      { offset: 10, limit: 10 },
      "token",
    );

    expect(post).toHaveBeenCalledWith(
      "/field-planner/assessment/v1/plan/facility/_search",
      {
        RequestInfo: expect.anything(),
        criteria: {
          planId: "ap1",
          filters: { phoneStatuses: ["QUALIFIED"] },
          searchText: "PHC",
          exportAll: false,
          includeResponseSummary: false,
        },
      },
      { params: { offset: 10, limit: 10 } },
    );
    expect(result).toBe(data);
  });

  it("sends the decisions in one bulk update and returns the response as sent", async () => {
    const data = { success: [], errors: [{ planFacilityId: "pf2", message: "Not allowed" }] };
    post.mockResolvedValue({ data });
    const decisions = [{ planFacilityId: "pf2", assignForField: true }];

    const result = await bulkUpdateFacilityDecisions("ap1", decisions, "token");

    expect(post).toHaveBeenCalledWith("/field-planner/assessment/v1/plan/facility/decision/_bulk-update", {
      RequestInfo: expect.anything(),
      planId: "ap1",
      decisions,
    });
    expect(result).toBe(data);
  });
});
