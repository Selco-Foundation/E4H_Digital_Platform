import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FileText } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { UPLOAD_LIMITS } from "../../constants/create-ticket";
import type { TicketUpload, useTicketUploads } from "../../hooks/use-ticket-uploads";
import { UploadField } from "./UploadField";

function uploadsWith(list: TicketUpload[] = []): ReturnType<typeof useTicketUploads> {
  return {
    limits: UPLOAD_LIMITS,
    uploads: list,
    errors: {},
    add: vi.fn(),
    remove: vi.fn(),
    isUploading: false,
    hasFir: false,
    documents: [],
  };
}

const photo = new File([new Uint8Array(200 * 1024)], "panel.png", { type: "image/png" });

describe("UploadField", () => {
  it("starts as a dashed box that hands picked files to the uploader", async () => {
    const user = userEvent.setup();
    const uploads = uploadsWith();
    render(
      <UploadField kind="image" label="Upload Images" emptyText="Tap to upload images" hint="Max 5" uploads={uploads} />,
    );

    expect(screen.getByRole("button", { name: "Tap to upload images" })).toBeInTheDocument();
    await user.upload(screen.getByLabelText("Upload Images"), photo);

    expect(uploads.add).toHaveBeenCalledWith("image", [photo]);
  });

  it("shows each file with its size and status, and removes it", async () => {
    const user = userEvent.setup();
    const uploads = uploadsWith([{ id: "u1", kind: "image", file: photo, status: "done", fileStoreId: "f1" }]);
    render(
      <UploadField kind="image" label="Upload Images" emptyText="Tap to upload images" hint="Max 5" uploads={uploads} />,
    );

    expect(screen.getByText("panel.png")).toBeInTheDocument();
    expect(screen.getByText("200 KB of 200 KB")).toBeInTheDocument();
    expect(screen.getByText("Complete")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove panel.png" }));
    expect(uploads.remove).toHaveBeenCalledWith("u1");
  });

  it("marks a required field and shows the uploader's error", () => {
    const uploads = { ...uploadsWith(), errors: { fir: "File size exceeds the limit" } };
    render(<UploadField kind="fir" required label="FIR" emptyText="Tap" hint="Upload the FIR" uploads={uploads} />);

    expect(screen.getByText("*")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("File size exceeds the limit");
  });
  it("offers phones a file row that reads No file selected, then Add once something is in", () => {
    const { rerender } = render(
      <UploadField kind="video" label="Upload Videos" emptyText="Tap to upload videos" hint="Max 2" uploads={uploadsWith()} />,
    );
    expect(screen.getByText("No file selected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Upload Videos" })).toBeInTheDocument();

    const clip = new File(["v"], "clip.mp4", { type: "video/mp4" });
    rerender(
      <UploadField
        kind="video"
        label="Upload Videos"
        emptyText="Tap to upload videos"
        hint="Max 2"
        uploads={uploadsWith([{ id: "v1", kind: "video", file: clip, status: "done", fileStoreId: "f1" }])}
      />,
    );
    expect(screen.queryByText("No file selected")).not.toBeInTheDocument();
    expect(screen.getAllByText("Add")).toHaveLength(2);
  });

  it("keeps only the drop box when the caller gives it an icon", () => {
    render(
      <UploadField kind="document" label="Upload Files" emptyText="Tap to upload files" hint="PDF" emptyIcon={FileText} uploads={uploadsWith()} />,
    );
    expect(screen.getByRole("button", { name: "Tap to upload files" })).toBeInTheDocument();
    expect(screen.queryByText("No file selected")).not.toBeInTheDocument();
  });
});
