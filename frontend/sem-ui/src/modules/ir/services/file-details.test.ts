import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchFileHeaders } from "./file-details";

const response = (ok: boolean, headers: Record<string, string> = {}, status = 200) => ({
  ok,
  status,
  headers: new Headers(headers),
  body: { cancel: vi.fn().mockResolvedValue(undefined) },
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchFileHeaders", () => {
  it("reads the name, type and size from a HEAD request", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      response(true, {
        "content-disposition": 'attachment; filename="a.pdf"',
        "content-type": "application/pdf",
        "content-length": "10",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchFileHeaders("https://store/a")).resolves.toEqual({
      contentDisposition: 'attachment; filename="a.pdf"',
      contentType: "application/pdf",
      contentLength: "10",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("https://store/a", { method: "HEAD" });
  });

  it("asks with GET when the store refuses HEAD, dropping the body", async () => {
    const get = response(true, { "content-type": "image/png" });
    const fetchMock = vi.fn().mockResolvedValueOnce(response(false, {}, 403)).mockResolvedValueOnce(get);
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchFileHeaders("https://store/b")).resolves.toMatchObject({ contentType: "image/png" });
    expect(fetchMock).toHaveBeenLastCalledWith("https://store/b");
    expect(get.body.cancel).toHaveBeenCalled();
  });

  it("fails when GET fails too", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("cors")).mockResolvedValueOnce(response(false, {}, 404)));

    await expect(fetchFileHeaders("https://store/c")).rejects.toThrow("404");
  });
});
