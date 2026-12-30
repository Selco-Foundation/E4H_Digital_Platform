import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  apiClient: { post: vi.fn() },
}));

import { apiClient } from "@/shared";
import { searchAmcConfigurations, searchAmcFacilitySummaries, searchAmcVisits } from "./amc";

const post = vi.mocked(apiClient.post);

afterEach(() => {
  post.mockReset();
});

describe("AMC services", () => {
  it("searches an AMC plan's configurations and returns the response as sent", async () => {
    const data = { AmcConfigurations: [{ id: "c1" }], TotalCount: 1 };
    post.mockResolvedValue({ data });

    const result = await searchAmcConfigurations(
      { tenantId: "in", amcPlanIds: ["amc1"] },
      { offset: 0, limit: 1 },
      "token",
    );

    expect(post).toHaveBeenCalledWith(
      "/asset-amc/v1/configuration/_search",
      { RequestInfo: expect.anything(), searchCriteria: { tenantId: "in", amcPlanIds: ["amc1"] } },
      { params: { tenantId: "in", offset: 0, limit: 1 } },
    );
    expect(result).toBe(data);
  });

  it("searches facilities' AMC summaries and returns the response as sent", async () => {
    const data = { FacilitiesAmcSummary: [{ facilityId: "f1", amcNumber: "2" }] };
    post.mockResolvedValue({ data });

    const result = await searchAmcFacilitySummaries({ tenantId: "in", facilityIds: ["f1"] }, "token");

    expect(post).toHaveBeenCalledWith(
      "/asset-amc/v1/visit/amc-summary/_search",
      { RequestInfo: expect.anything(), searchCriteria: { tenantId: "in", facilityIds: ["f1"] } },
      { params: { tenantId: "in" } },
    );
    expect(result).toBe(data);
  });

  it("searches a facility's AMC visits and returns the response as sent", async () => {
    const data = { ScheduledVisits: [{ id: "v1" }], TotalCount: 1 };
    post.mockResolvedValue({ data });
    const criteria = { tenantId: "in", amcConfigurationIds: ["c1"], statuses: ["APPROVED"], searchText: "PHC" };

    const result = await searchAmcVisits(criteria, { offset: 10, limit: 10 }, "token");

    expect(post).toHaveBeenCalledWith(
      "/asset-amc/v1/visit/_search",
      { RequestInfo: expect.anything(), searchCriteria: criteria },
      { params: { tenantId: "in", offset: 10, limit: 10 } },
    );
    expect(result).toBe(data);
  });
});
