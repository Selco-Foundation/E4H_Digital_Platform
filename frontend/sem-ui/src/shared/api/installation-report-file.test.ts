import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchInstallationReportFile } from "./installation-report-file";

afterEach(() => {
  vi.unstubAllGlobals();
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
