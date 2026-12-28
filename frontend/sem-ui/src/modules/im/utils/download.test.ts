import { afterEach, describe, expect, it, vi } from "vitest";
import { downloadFile, getUrlExtension } from "./download";

afterEach(() => vi.unstubAllGlobals());

describe("getUrlExtension", () => {
  it("reads the extension without the query string", () => {
    expect(getUrlExtension("https://files/clip.MOV?sig=1#t", "mp4")).toBe("mov");
    expect(getUrlExtension("1796887479077jqeXkQMuEp.mp4", "")).toBe("mp4");
  });

  it("falls back when the file has none", () => {
    expect(getUrlExtension("https://files/clip", "mp4")).toBe("mp4");
  });
});

describe("downloadFile", () => {
  it("fails when the file store says no", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    await expect(downloadFile("https://files/clip.mp4", "Video 1.mp4")).rejects.toThrow("404");
  });
});
