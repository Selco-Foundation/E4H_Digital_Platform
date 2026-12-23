import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { searchApprovedInstallationReports } from "./installation-report";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset();
});

describe("searchApprovedInstallationReports", () => {
  it("posts RequestInfo with the tenant and field plan as params and returns the raw data", async () => {
    const raw = { InstallationReportDocuments: [{ filestoreId: "fs1" }] };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });

    await expect(searchApprovedInstallationReports("in", "fp1", "token-1", { uuid: "u1" })).resolves.toBe(raw);
    expect(apiClient.post).toHaveBeenCalledWith(
      "/activity/v1/activities/installation-report/fieldplan/_search",
      { RequestInfo: expect.objectContaining({ authToken: "token-1" }) },
      { params: { tenantId: "in", fieldPlanId: "fp1" } },
    );
  });
});
