import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { TicketUpload, useTicketUploads } from "../../hooks/use-ticket-uploads";
import { UploadField } from "./UploadField";

function uploadsWith(list: TicketUpload[] = []): ReturnType<typeof useTicketUploads> {
  return {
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
    expect(screen.getByText("200 KB")).toBeInTheDocument();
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
});
