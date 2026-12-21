import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { AuditTrailTimeline } from "./audit-trail-timeline";
import { LabeledValueGroup } from "./labeled-value-group";
import { DocumentTile, ImageThumbnailGrid, VideoTile } from "./review-media";
import { ReviewInfoCard } from "./review-info-card";
import { ReviewSectionCard } from "./review-section-card";

describe("ReviewInfoCard", () => {
  it("shows each fact and the badge", () => {
    render(
      <ReviewInfoCard
        items={[
          { label: "District", value: "Mysuru" },
          { label: "Status", value: "Submitted" },
        ]}
        badge={<span>Rectification</span>}
        highlighted
      />,
    );

    expect(screen.getByText("District").nextSibling).toHaveTextContent("Mysuru");
    expect(screen.getByText("Rectification")).toBeInTheDocument();
  });
});

describe("AuditTrailTimeline", () => {
  it("lists each checkpoint with the reasons given", () => {
    render(
      <AuditTrailTimeline
        title="Audit Trail"
        checkpoints={[
          {
            id: "2",
            label: "Rejected",
            date: "05/01/2026",
            rejected: true,
            sections: [{ id: "PANEL", label: "Panel", reasons: [{ reason: "Blurry", comment: "Retake" }] }],
          },
          { id: "1", label: "Submitted", date: "04/01/2026" },
        ]}
      />,
    );

    const items = screen.getAllByRole("listitem").filter((item) => item.parentElement?.tagName === "OL");
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText("Panel")).toBeInTheDocument();
    expect(within(items[0]).getByText("Blurry")).toBeInTheDocument();
    expect(within(items[0]).getByText(/Retake/)).toBeInTheDocument();
  });

  it("renders nothing without checkpoints", () => {
    const { container } = render(<AuditTrailTimeline title="Audit Trail" checkpoints={[]} />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe("LabeledValueGroup", () => {
  it("shows its rows under the title", () => {
    render(<LabeledValueGroup title="Details" items={[{ label: "Brand", value: "Acme", warning: true }]} />);

    expect(screen.getByText("Details")).toBeInTheDocument();
    expect(screen.getByText("Acme")).toHaveClass("text-failure-100");
  });

  it("renders nothing when empty", () => {
    const { container } = render(<LabeledValueGroup title="Details" />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe("ReviewSectionCard", () => {
  function Harness({ onOpen }: { onOpen: (open: boolean) => void }) {
    const [expanded, setExpanded] = useState(false);
    return (
      <ReviewSectionCard
        id="PANEL"
        title="Panel Summary"
        expanded={expanded}
        onExpandedChange={(open) => {
          onOpen(open);
          setExpanded(open);
        }}
        headerAction={<button type="button">Add reason</button>}
        chips={<span>Blurry</span>}
      >
        <p>Body</p>
      </ReviewSectionCard>
    );
  }

  it("opens on its title and shows the chips either way", async () => {
    const onOpen = vi.fn();
    render(<Harness onOpen={onOpen} />);

    expect(screen.getByText("Blurry")).toBeInTheDocument();
    expect(screen.queryByText("Body")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Panel Summary" }));

    expect(onOpen).toHaveBeenCalledWith(true);
    expect(screen.getByText("Body")).toBeInTheDocument();
  });

  it("offers a retry when its content failed to load", async () => {
    const onRetry = vi.fn();
    render(
      <ReviewSectionCard
        id="X"
        title="X"
        expanded
        onExpandedChange={vi.fn()}
        error={{ message: "Could not load", retryLabel: "Retry", onRetry }}
      >
        <p>Body</p>
      </ReviewSectionCard>,
    );

    expect(screen.queryByText("Body")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalled();
  });
});

describe("ImageThumbnailGrid", () => {
  it("opens a photo full size with its caption", async () => {
    render(
      <ImageThumbnailGrid
        label="Panel"
        images={[{ url: "https://img/1", caption: [{ label: "Serial Number", value: "SN1" }] }]}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Panel 1" }));

    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("SN1")).toBeInTheDocument();
  });
});

describe("VideoTile / DocumentTile", () => {
  it("links a video for download", () => {
    render(<VideoTile video={{ url: "https://v/1", name: "Video 1.mp4", size: "2 MB" }} downloadLabel="Download" />);

    expect(screen.getByRole("link", { name: "Download Video 1.mp4" })).toHaveAttribute("download", "Video 1.mp4");
  });

  it("saves a document through the caller when it handles the download", async () => {
    const onDownload = vi.fn();
    render(<DocumentTile file={{ url: "https://d/1", name: "Report.pdf" }} downloadLabel="Download" onDownload={onDownload} />);

    await userEvent.click(screen.getByRole("button", { name: "Download Report.pdf" }));

    expect(onDownload).toHaveBeenCalled();
  });
});
