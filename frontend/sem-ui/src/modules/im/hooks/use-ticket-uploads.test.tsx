import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../services/file-upload", () => ({ uploadIncidentFile: vi.fn(), uploadIncidentVideo: vi.fn() }));

import { useAuthStore } from "@/shared";
import { uploadIncidentFile, uploadIncidentVideo } from "../services/file-upload";
import { useTicketUploads } from "./use-ticket-uploads";

const file = (name: string, type: string, size = 1024) => new File([new Uint8Array(size)], name, { type });

beforeEach(() => {
  useAuthStore.setState({ accessToken: "token-1", employeeTenantId: "ka" });
  vi.mocked(uploadIncidentFile).mockResolvedValue({ fileStoreId: "img-1" });
  vi.mocked(uploadIncidentVideo).mockResolvedValue({ fileStoreId: "vid-1", masterFileStoreId: "hls-1" });
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, employeeTenantId: null });
  vi.clearAllMocks();
});

describe("useTicketUploads", () => {
  it("uploads a photo and lists it for the ticket", async () => {
    const { result } = renderHook(() => useTicketUploads());

    act(() => result.current.add("image", [file("panel.png", "image/png")]));
    expect(result.current.isUploading).toBe(true);

    await waitFor(() => expect(result.current.isUploading).toBe(false));
    expect(uploadIncidentFile).toHaveBeenCalledWith(expect.any(File), "ka", "token-1", expect.any(Function));
    expect(result.current.documents).toEqual([
      { fileStoreId: "img-1", documentUid: "", documentType: "image/png", additionalDetails: {} },
    ]);
  });

  it("sends a video to the video endpoint and keeps its HLS copy", async () => {
    const { result } = renderHook(() => useTicketUploads());

    act(() => result.current.add("video", [file("clip.mp4", "video/mp4")]));

    await waitFor(() => expect(result.current.documents).toHaveLength(2));
    expect(uploadIncidentVideo).toHaveBeenCalled();
    expect(result.current.documents[0]).toMatchObject({ fileStoreId: "hls-1", documentType: "HLS" });
  });

  it("turns away a file of the wrong type or over the size limit", () => {
    const { result } = renderHook(() => useTicketUploads());

    act(() => result.current.add("image", [file("notes.txt", "text/plain")]));
    expect(result.current.errors.image).toBe("This file type is not supported");

    act(() => result.current.add("fir", [file("fir.pdf", "application/pdf", 6 * 1024 * 1024)]));
    expect(result.current.errors.fir).toBe("Please upload file of less than 5MB");
    expect(uploadIncidentFile).not.toHaveBeenCalled();
  });

  it("names each kind's own size limit", () => {
    const { result } = renderHook(() => useTicketUploads());
    // Claims a size without allocating it.
    const sized = (name: string, type: string, mb: number) =>
      Object.defineProperty(file(name, type), "size", { value: mb * 1024 * 1024 });

    act(() => result.current.add("video", [sized("clip.mp4", "video/mp4", 51)]));
    expect(result.current.errors.video).toBe("Please upload file of less than 50MB");

    act(() => result.current.add("image", [sized("panel.png", "image/png", 11)]));
    expect(result.current.errors.image).toBe("Please upload file of less than 10MB");
    expect(uploadIncidentVideo).not.toHaveBeenCalled();
  });

  it("stops at the most files a kind allows", () => {
    const { result } = renderHook(() => useTicketUploads());

    act(() =>
      result.current.add(
        "video",
        [file("a.mp4", "video/mp4"), file("b.mp4", "video/mp4"), file("c.mp4", "video/mp4")],
      ),
    );

    expect(uploadIncidentVideo).toHaveBeenCalledTimes(2);
    expect(result.current.errors.video).toBe("You have reached the maximum number of files");
  });

  it("marks a failed upload, keeps it out of the ticket, and can remove it", async () => {
    vi.mocked(uploadIncidentFile).mockRejectedValue(new Error("down"));
    const { result } = renderHook(() => useTicketUploads());

    act(() => result.current.add("image", [file("panel.png", "image/png")]));

    await waitFor(() => expect(result.current.uploads[0].status).toBe("failed"));
    expect(result.current.documents).toEqual([]);
    expect(result.current.errors.image).toBe("File could not be uploaded");

    act(() => result.current.remove(result.current.uploads[0].id));
    expect(result.current.uploads).toEqual([]);
  });

  it("counts an FIR once it is uploaded", async () => {
    const { result } = renderHook(() => useTicketUploads());
    act(() => result.current.add("fir", [file("fir.pdf", "application/pdf")]));
    await waitFor(() => expect(result.current.hasFir).toBe(true));
    expect(result.current.documents[0].documentType).toBe("FIR_DOCUMENT");
  });

  it("shows how much of a file has been sent", async () => {
    vi.mocked(uploadIncidentFile).mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useTicketUploads());

    act(() => result.current.add("image", [file("panel.png", "image/png")]));
    expect(result.current.uploads[0].progress).toBe(0);

    const onUploadProgress = vi.mocked(uploadIncidentFile).mock.calls[0][3]!;
    act(() => onUploadProgress({ loaded: 410, total: 1024, progress: 0.4, bytes: 410, lengthComputable: true }));
    expect(result.current.uploads[0].progress).toBe(40);
  });

  it("retries a failed upload in the same entry until it is done", async () => {
    vi.mocked(uploadIncidentFile).mockRejectedValueOnce(new Error("down"));
    const { result } = renderHook(() => useTicketUploads());

    act(() => result.current.add("image", [file("panel.png", "image/png")]));
    await waitFor(() => expect(result.current.uploads[0].status).toBe("failed"));
    const { id } = result.current.uploads[0];

    act(() => result.current.retry(id));
    expect(result.current.uploads).toHaveLength(1);
    expect(result.current.uploads[0]).toMatchObject({ id, status: "uploading", progress: 0 });
    expect(result.current.errors.image).toBeUndefined();

    await waitFor(() => expect(result.current.uploads[0]).toMatchObject({ id, status: "done", fileStoreId: "img-1" }));
    expect(uploadIncidentFile).toHaveBeenCalledTimes(2);
  });

  it("counts finished files per kind, a video once though documents lists its HLS copy too", async () => {
    const { result } = renderHook(() => useTicketUploads());

    act(() => result.current.add("image", [file("panel.png", "image/png")]));
    act(() => result.current.add("video", [file("clip.mp4", "video/mp4")]));

    await waitFor(() => expect(result.current.isUploading).toBe(false));
    expect(result.current.documents).toHaveLength(3);
    expect(result.current.doneCount("image")).toBe(1);
    expect(result.current.doneCount("video")).toBe(1);
  });
});
