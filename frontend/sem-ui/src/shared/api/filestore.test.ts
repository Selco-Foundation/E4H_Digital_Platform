import { describe, expect, it, vi, beforeEach } from "vitest";
import { apiClient } from "./client";
import { fetchFileUrls, uploadFile } from "./filestore";

vi.mock("./client", () => ({
  apiClient: { post: vi.fn(), get: vi.fn() },
}));

describe("fetchFileUrls", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
  });

  it("returns an empty list without calling the API when fileStoreIds is empty", async () => {
    const result = await fetchFileUrls([], "tenant-1", "token-1");

    expect(apiClient.get).not.toHaveBeenCalled();
    expect(result).toEqual({ fileStoreIds: [] });
  });

  it("gets the file urls with tenantId and comma-joined fileStoreIds as params", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { fileStoreIds: [] } });

    await fetchFileUrls(["fs1", "fs2"], "tenant-1", "token-1");

    expect(apiClient.get).toHaveBeenCalledWith("/filestore/v1/files/url", {
      params: { tenantId: "tenant-1", fileStoreIds: "fs1,fs2" },
    });
  });

  it("keeps only the first comma-joined url segment for each entry (egov-filestore thumbnail concatenation)", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        fileStoreIds: [
          {
            id: "fs1",
            url: "https://host/original?sig=a,https://host/large?sig=b,https://host/medium?sig=c",
          },
          { id: "fs2", url: "https://host/single-file?sig=d" },
        ],
      },
    });

    const result = await fetchFileUrls(["fs1", "fs2"], "tenant-1", "token-1");

    expect(result.fileStoreIds).toEqual([
      { id: "fs1", url: "https://host/original?sig=a" },
      { id: "fs2", url: "https://host/single-file?sig=d" },
    ]);
  });

  it("leaves an entry's url undefined when the response entry has no url", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { fileStoreIds: [{ id: "fs1" }] } });

    const result = await fetchFileUrls(["fs1"], "tenant-1", "token-1");

    expect(result.fileStoreIds).toEqual([{ id: "fs1", url: undefined }]);
  });

  it("defaults fileStoreIds to an empty array when the response omits it", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: {} });

    const result = await fetchFileUrls(["fs1"], "tenant-1", "token-1");

    expect(result).toEqual({ fileStoreIds: [] });
  });
});

describe("uploadFile", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("posts the file, tenant and module as multipart and returns the response verbatim", async () => {
    const raw = { files: [{ fileStoreId: "fs-1", tenantId: "tenant-1" }] };
    vi.mocked(apiClient.post).mockResolvedValue({ data: raw });
    const file = new File(["x"], "me.png", { type: "image/png" });

    const result = await uploadFile(file, "tenant-1", "employee-profile");

    const [url, body, config] = vi.mocked(apiClient.post).mock.calls[0];
    expect(url).toBe("/filestore/v1/files");
    expect((body as FormData).get("file")).toMatchObject({ name: "me.png", type: "image/png" });
    expect((body as FormData).get("tenantId")).toBe("tenant-1");
    expect((body as FormData).get("module")).toBe("employee-profile");
    expect(config).toEqual({ headers: { "Content-Type": "multipart/form-data" } });
    expect(result).toBe(raw);
  });
});
