import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchFileUrls } from "../api/filestore";
import { fetchInstallationReportFile } from "../api/installation-report-file";
import { useAuthStore } from "../stores/auth-store";
import type { InstallationReportSearchResponse } from "../types/installation-report";
import { saveFile } from "../utils/installation-report-zip";
import {
  InstallationReportDownloadError,
  useDownloadInstallationReport,
  useDownloadInstallationReportsZip,
} from "./use-installation-report-downloads";

vi.mock("../api/filestore", () => ({ fetchFileUrls: vi.fn() }));
vi.mock("../api/installation-report-file", () => ({ fetchInstallationReportFile: vi.fn() }));
vi.mock("../utils/installation-report-zip", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/installation-report-zip")>()),
  saveFile: vi.fn(),
}));

const searchReports = vi.fn<(id: string, tenantId: string, accessToken: string, user?: unknown) => Promise<InstallationReportSearchResponse>>();

const initialAuth = useAuthStore.getState();
const employee = { uuid: "u1", roles: [] };

function wrapper({ children }: { children: ReactNode }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

async function download() {
  const { result } = renderHook(() => useDownloadInstallationReportsZip(searchReports), { wrapper });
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
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "in", user: employee });
  searchReports.mockReset();
  vi.mocked(saveFile).mockReset();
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

describe("useDownloadInstallationReportsZip", () => {
  it("zips every approved report the search finds", async () => {
    searchReports.mockResolvedValue({
      InstallationReportDocuments: [
        { filestoreId: "fs1", facilityName: "PHC", projectName: "P1" },
        { filestoreId: "fs2", facilityName: "CHC", projectName: "P1" },
      ],
    });

    const { outcome } = await download();

    expect(searchReports).toHaveBeenCalledWith("fp1", "in", "token-1", employee);
    expect(fetchFileUrls).toHaveBeenCalledWith(["fs1"], "in", "token-1", employee);
    const zip = await JSZip.loadAsync(await outcome!.arrayBuffer());
    expect(Object.keys(zip.files).sort()).toEqual(["CHC_P1.pdf", "PHC_P1.pdf"]);
    await expect(zip.file("PHC_P1.pdf")!.async("string")).resolves.toBe("%PDF-https://store/fs1");
  });

  it("returns null when there are no approved reports", async () => {
    searchReports.mockResolvedValue({ InstallationReportDocuments: [] });

    const { outcome, failure } = await download();

    expect(failure).toBeUndefined();
    expect(outcome).toBeNull();
    expect(fetchInstallationReportFile).not.toHaveBeenCalled();
  });

  it("fails when the response has no report list", async () => {
    searchReports.mockResolvedValue({});

    const { failure } = await download();

    expect(failure).toBeInstanceOf(InstallationReportDownloadError);
  });

  it("fails when a report is incomplete or not a PDF", async () => {
    searchReports.mockResolvedValue({
      InstallationReportDocuments: [{ filestoreId: "fs1", facilityName: "PHC" }],
    });
    expect((await download()).failure).toBeInstanceOf(InstallationReportDownloadError);

    searchReports.mockResolvedValue({
      InstallationReportDocuments: [{ filestoreId: "fs1", facilityName: "PHC", projectName: "P1" }],
    });
    vi.mocked(fetchInstallationReportFile).mockResolvedValue(new Blob(["<html>"]));
    expect((await download()).failure).toBeInstanceOf(InstallationReportDownloadError);
  });
});

describe("useDownloadInstallationReport", () => {
  it("saves a PDF under the shown name", async () => {
    vi.mocked(fetchInstallationReportFile).mockResolvedValue(new Blob(["%PDF-1.7"]));

    const { result } = renderHook(() => useDownloadInstallationReport(), { wrapper });
    await act(() => result.current.mutateAsync({ url: "https://s/r", filename: "PHC_Project.pdf" }));

    expect(saveFile).toHaveBeenCalledWith(expect.any(Blob), "PHC_Project.pdf");
  });

  it("refuses a file that isn't a PDF", async () => {
    vi.mocked(fetchInstallationReportFile).mockResolvedValue(new Blob(["<html>"]));

    const { result } = renderHook(() => useDownloadInstallationReport(), { wrapper });

    await expect(result.current.mutateAsync({ url: "https://s/r", filename: "a.pdf" })).rejects.toThrow("not a PDF");
    expect(saveFile).not.toHaveBeenCalled();
  });
});
