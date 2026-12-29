import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../utils/download", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../utils/download")>()),
  downloadFile: vi.fn().mockResolvedValue(undefined),
}));

import { downloadFile } from "../../utils/download";
import type { TimelineEntry } from "../../utils/ticket-summary";
import { TicketTimeline } from "./TicketTimeline";

function entry(overrides: Partial<TimelineEntry>): TimelineEntry {
  return { id: "x", titleKey: "CS_COMMON_X", title: "X", date: "30-09-2026", fields: [], comments: [], documents: [], ...overrides };
}

const entries = [
  entry({
    id: "1",
    title: "RESOLVED",
    updatedBy: "Selco Solar Light Pvt Ltd",
    contact: "9449595090",
    comments: ["Issue resolved"],
    documents: [{ url: "https://files/report.pdf", name: "report.pdf", kind: "pdf" }],
  }),
  entry({
    id: "2",
    title: "PENDINGFORASSIGNMENT",
    fields: [{ labelKey: "WF_REOPEN_REASON", label: "Reopen reason", value: "Still broken" }],
  }),
];

afterEach(() => vi.clearAllMocks());

describe("TicketTimeline", () => {
  it("labels each file with its own extension and downloads videos instead of opening them", async () => {
    const user = userEvent.setup();
    render(
      <TicketTimeline
        entries={[
          entry({
            id: "1",
            title: "FILED",
            documents: [
              { url: "https://files/1796uC.png", name: "1796uC.png", kind: "image" },
              { url: "https://files/1796jq.mp4", name: "1796jq.mp4", kind: "video" },
            ],
          }),
        ]}
      />,
    );

    const panel = screen.getByRole("region", { name: "FILED" });
    expect(within(panel).getByText("PNG")).toBeInTheDocument();
    expect(within(panel).getByText("MP4")).toBeInTheDocument();
    expect(within(panel).queryByText("VIDE")).not.toBeInTheDocument();
    expect(within(panel).queryByRole("link", { name: "Download 1796jq.mp4" })).not.toBeInTheDocument();

    await user.click(within(panel).getByRole("button", { name: "Download 1796jq.mp4" }));
    expect(downloadFile).toHaveBeenCalledWith("https://files/1796jq.mp4", "1796jq.mp4");
  });

  it("opens on the newest step and shows who updated it, the comments and the documents", () => {
    render(<TicketTimeline entries={entries} />);

    expect(screen.getByRole("button", { name: /RESOLVED/ })).toHaveAttribute("aria-current", "step");
    const panel = screen.getByRole("region", { name: "RESOLVED" });
    expect(within(panel).getByText("Selco Solar Light Pvt Ltd")).toBeInTheDocument();
    expect(within(panel).getByText("9449595090")).toBeInTheDocument();
    expect(within(panel).getByText("Issue resolved")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: "Download report.pdf" })).toHaveAttribute(
      "href",
      "https://files/report.pdf",
    );
  });

  it("shows another step's details when it is picked", async () => {
    const user = userEvent.setup();
    render(<TicketTimeline entries={entries} />);

    await user.click(screen.getByRole("button", { name: /PENDINGFORASSIGNMENT/ }));

    const panel = screen.getByRole("region", { name: "PENDINGFORASSIGNMENT" });
    expect(within(panel).getByText("Reopen reason")).toBeInTheDocument();
    expect(within(panel).getByText("Still broken")).toBeInTheDocument();
    expect(within(panel).getByText("-")).toBeInTheDocument();
  });

  it("opens a tapped step's details under it, for phones, and closes them on a second tap", async () => {
    const user = userEvent.setup();
    render(<TicketTimeline entries={entries} />);
    const step = screen.getByRole("button", { name: /PENDINGFORASSIGNMENT/ });
    expect(step).toHaveAttribute("aria-expanded", "false");

    await user.click(step);
    expect(step).toHaveAttribute("aria-expanded", "true");
    expect(within(step.closest("li")!).getByText("Still broken")).toBeInTheDocument();

    await user.click(step);
    expect(step).toHaveAttribute("aria-expanded", "false");
    expect(within(step.closest("li")!).queryByText("Still broken")).not.toBeInTheDocument();
  });

  it("says so when there are no steps", () => {
    render(<TicketTimeline entries={[]} />);
    expect(screen.getByText("No updates yet")).toBeInTheDocument();
  });
});
