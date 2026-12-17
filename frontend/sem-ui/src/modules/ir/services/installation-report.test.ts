import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared";
import { fetchInstallationReportFile, searchApprovedInstallationReports } from "./installation-report";

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, apiClient: { post: vi.fn(), get: vi.fn() } };
});

beforeEach(() => {
  vi.mocked(apiClient.post).mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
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

describe("fetchInstallationReportFile", () => {
  it("returns the file at the URL", async () => {
    const file = new Blob(["%PDF-1"]);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, blob: () => Promise.resolve(file) });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchInstallationReportFile("https://store/r.pdf")).resolves.toBe(file);
    expect(fetchMock).toHaveBeenCalledWith("https://store/r.pdf");
  });

  it("fails on an error status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 403 }));

    await expect(fetchInstallationReportFile("https://store/r.pdf")).rejects.toThrow("403");
  });
});
