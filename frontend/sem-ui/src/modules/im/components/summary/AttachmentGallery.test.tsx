import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AttachmentGallery } from "./AttachmentGallery";

describe("AttachmentGallery", () => {
  it("shows photos, files and videos as tiles that open full size", () => {
    render(
      <AttachmentGallery
        images={["https://files/panel.png", "https://files/fir.pdf"]}
        videos={[{ original: "https://files/clip.mp4" }, { master: null, original: null }]}
      />,
    );

    expect(screen.getByRole("img", { name: "Attachment 1" })).toHaveAttribute("src", "https://files/panel.png");
    expect(screen.getByRole("link", { name: "Attachment 2" })).toHaveTextContent("fir.pdf");
    expect(screen.getByRole("link", { name: "Video 1" })).toHaveAttribute("href", "https://files/clip.mp4");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("says so when the ticket has no attachments", () => {
    render(<AttachmentGallery images={[]} videos={[]} />);
    expect(screen.getByText("No attachments")).toBeInTheDocument();
  });
});
