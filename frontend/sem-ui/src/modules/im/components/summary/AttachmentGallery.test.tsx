import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../utils/download", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../utils/download")>()),
  downloadFile: vi.fn().mockResolvedValue(undefined),
}));

import { downloadFile } from "../../utils/download";
import { AttachmentGallery } from "./AttachmentGallery";

afterEach(() => vi.clearAllMocks());

describe("AttachmentGallery", () => {
  it("shows photos and files as tiles that open full size, and videos as download-only cards", () => {
    render(
      <AttachmentGallery
        images={["https://files/panel.png", "https://files/fir.pdf"]}
        videos={[{ original: "https://files/clip.mp4" }, { master: null, original: null }]}
      />,
    );

    expect(screen.getByRole("img", { name: "Attachment 1" })).toHaveAttribute("src", "https://files/panel.png");
    expect(screen.getByRole("link", { name: "Attachment 2" })).toHaveTextContent("fir.pdf");
    expect(screen.getByText("Video 1")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Video/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("downloads a video instead of playing it", async () => {
    render(<AttachmentGallery images={[]} videos={[{ original: "https://files/clip.mov?sig=1" }]} />);

    fireEvent.click(screen.getByRole("button", { name: "Download Video 1" }));

    expect(downloadFile).toHaveBeenCalledWith("https://files/clip.mov?sig=1", "Video 1.mov");
    await waitFor(() => expect(screen.getByRole("button", { name: "Download Video 1" })).toBeEnabled());
  });

  it("says so when the ticket has no attachments", () => {
    render(<AttachmentGallery images={[]} videos={[]} />);
    expect(screen.getByText("No attachments")).toBeInTheDocument();
  });
});
