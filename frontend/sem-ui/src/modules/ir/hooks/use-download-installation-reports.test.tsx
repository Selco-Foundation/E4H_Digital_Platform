import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchFileUrls, useAuthStore } from "@/shared";
import { fetchInstallationReportFile, searchApprovedInstallationReports } from "../services/installation-report";
import { InstallationReportDownloadError, useDownloadInstallationReports } from "./use-download-installation-reports";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  fetchFileUrls: vi.fn(),
}));
vi.mock("../services/installation-report", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../services/installation-report")>()),
  searchApprovedInstallationReports: vi.fn(),
  fetchInstallationReportFile: vi.fn(),
}));

const initialAuth = useAuthStore.getState();
const reviewer = { uuid: "u1", roles: [] };

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

async function download() {
  const { result } = renderHook(() => useDownloadInstallationReports(), { wrapper });
  let outcome: Blob | null = null;
  let failure: unknown;
  await act(async () => {
    try {
      outcome = await result.current.mutateAsync("fp1");
    } catch (error) {
      failure = error;
    }
  });
  return { outcome: outcome as Blob | null, failure };
}

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: reviewer });
  vi.mocked(searchApprovedInstallationReports).mockReset();
  vi.mocked(fetchFileUrls).mockReset();
  vi.mocked(fetchInstallationReportFile).mockReset();
  vi.mocked(fetchFileUrls).mockImplementation(async (ids) => ({
    fileStoreIds: ids.map((id) => ({ id, url: `https://store/${id}` })),
  }));
  vi.mocked(fetchInstallationReportFile).mockImplementation(async (url) => new Blob([`%PDF-${url}`]));
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("useDownloadInstallationReports", () => {
  it("zips every approved report of the field plan", async () => {
    vi.mocked(searchApprovedInstallationReports).mockResolvedValue({
      InstallationReportDocuments: [
        { filestoreId: "fs1", facilityName: "PHC", projectName: "P1" },
        { filestoreId: "fs2", facilityName: "CHC", projectName: "P1" },
      ],
    });

    const { outcome } = await download();

    expect(searchApprovedInstallationReports).toHaveBeenCalledWith("in", "fp1", "token-1", reviewer);
    expect(fetchFileUrls).toHaveBeenCalledWith(["fs1"], "in", "token-1", reviewer);
    const zip = await JSZip.loadAsync(await outcome!.arrayBuffer());
    expect(Object.keys(zip.files).sort()).toEqual(["CHC_P1.pdf", "PHC_P1.pdf"]);
    await expect(zip.file("PHC_P1.pdf")!.async("string")).resolves.toBe("%PDF-https://store/fs1");
  });

  it("returns null when the plan has no approved reports", async () => {
    vi.mocked(searchApprovedInstallationReports).mockResolvedValue({ InstallationReportDocuments: [] });

    const { outcome, failure } = await download();

    expect(failure).toBeUndefined();
    expect(outcome).toBeNull();
    expect(fetchInstallationReportFile).not.toHaveBeenCalled();
  });

  it("fails when the response has no report list", async () => {
    vi.mocked(searchApprovedInstallationReports).mockResolvedValue({});

    const { failure } = await download();

    expect(failure).toBeInstanceOf(InstallationReportDownloadError);
  });

  it("fails when a report is incomplete or not a PDF", async () => {
    vi.mocked(searchApprovedInstallationReports).mockResolvedValue({
      InstallationReportDocuments: [{ filestoreId: "fs1", facilityName: "PHC" }],
    });
    expect((await download()).failure).toBeInstanceOf(InstallationReportDownloadError);

    vi.mocked(searchApprovedInstallationReports).mockResolvedValue({
      InstallationReportDocuments: [{ filestoreId: "fs1", facilityName: "PHC", projectName: "P1" }],
    });
    vi.mocked(fetchInstallationReportFile).mockResolvedValue(new Blob(["<html>"]));
    expect((await download()).failure).toBeInstanceOf(InstallationReportDownloadError);
  });
});
