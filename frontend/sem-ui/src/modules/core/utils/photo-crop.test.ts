import { afterEach, describe, expect, it, vi } from "vitest";
import { cropPhoto } from "./photo-crop";

function stubImage(loads: boolean) {
  vi.stubGlobal(
    "Image",
    class {
      onload?: () => void;
      onerror?: () => void;
      set src(_url: string) {
        queueMicrotask(() => (loads ? this.onload?.() : this.onerror?.()));
      }
    },
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("cropPhoto", () => {
  it("draws the selected area to a 512px JPEG named after the picked file", async () => {
    stubImage(true);
    const context = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(context as never);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(new Blob(["jpg"])));

    const file = await cropPhoto("blob:me", { x: 10, y: 20, width: 300, height: 300 }, "me.photo.png");

    expect(context.drawImage).toHaveBeenCalledWith(expect.anything(), 10, 20, 300, 300, 0, 0, 512, 512);
    expect(file.name).toBe("me.photo.jpg");
    expect(file.type).toBe("image/jpeg");
  });

  it("fails on a file the browser can't decode", async () => {
    stubImage(false);

    await expect(cropPhoto("blob:bad", { x: 0, y: 0, width: 1, height: 1 }, "bad.png")).rejects.toThrow();
  });
});
