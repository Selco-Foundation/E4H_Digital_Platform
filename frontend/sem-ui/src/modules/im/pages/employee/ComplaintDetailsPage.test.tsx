import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComplaintDetailsData, WorkflowDetailsData } from "../../types/incident-details";

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
  useBoundary: () => ({ data: undefined }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-complaint-details", () => ({ useComplaintDetails: vi.fn() }));
vi.mock("../../hooks/use-ticket-action", () => ({ useTicketAction: vi.fn() }));
vi.mock("../../hooks/use-ticket-action-options", () => ({
  useTicketActionOptions: () => ({
    reasons: [{ code: "CS_REOPEN_OPTION_ONE", label: "Not fixed", wantsComment: false }],
    assignees: [],
    isLoading: false,
  }),
}));

import { useAuthStore } from "@/shared";
import { useComplaintDetails } from "../../hooks/use-complaint-details";
import { useTicketAction } from "../../hooks/use-ticket-action";
import { ComplaintDetailsPage } from "./ComplaintDetailsPage";

function makeComplaintDetails(overrides: Partial<ComplaintDetailsData> = {}): ComplaintDetailsData {
  return {
    incidentId: "KA-1",
    tenantId: "ka",
    rows: [],
    incident: {
      tenantId: "ka",
      incidentId: "KA-1",
      applicationStatus: "RESOLVED",
      incidentType: "Inverter",
      incidentSubType: "NotWorking",
      systemFunctional: "NON_FUNCTIONAL",
    },
    workflow: {},
    images: ["https://cdn/fallback.png"],
    videos: [],
    thumbnails: [],
    ...overrides,
  };
}

function makeWorkflowDetails(overrides: Partial<WorkflowDetailsData> = {}): WorkflowDetailsData {
  return {
    timeline: [
      { performedAction: "RESOLVE", status: "RESOLVED", assigner: { name: "Selco" }, wfComment: ["Issue resolved"] },
      {
        performedAction: "APPLY",
        status: "PENDINGFORASSIGNMENT",
        thumbnailsToShow: { fullImage: ["https://cdn/panel.png"], videos: [] },
      },
    ],
    nextActions: [
      { action: "REOPEN", roles: ["COMPLAINANT"] } as never,
      { action: "CLOSE", roles: ["COMPLAINANT"] } as never,
    ],
    processInstances: [],
    ...overrides,
  };
}

const mutate = vi.fn();

function mockDetails(overrides: Partial<ReturnType<typeof useComplaintDetails>> = {}) {
  vi.mocked(useComplaintDetails).mockReturnValue({
    complaintDetails: makeComplaintDetails(),
    workflowDetails: makeWorkflowDetails(),
    isLoading: false,
    isError: false,
    error: null,
    revalidate: vi.fn(),
    ...overrides,
  } as never);
}

beforeEach(() => {
  window.history.pushState({}, "", "/sem-ui/employee/im/complaint/details/KA-1/ka");
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: "COMPLAINANT" }] } });
  mutate.mockReset();
  vi.mocked(useTicketAction).mockReturnValue({ mutate, isPending: false } as never);
  mockDetails();
});

afterEach(() => {
  useAuthStore.setState({ user: null });
});

describe("ComplaintDetailsPage", () => {
  it("shows the filed date from the created time when it has no filed date", () => {
    mockDetails({
      complaintDetails: makeComplaintDetails({
        incident: {
          ...makeComplaintDetails().incident,
          filedDate: 0,
          auditDetails: { createdTime: new Date(2026, 11, 4).getTime() },
        },
      }),
    });
    render(<ComplaintDetailsPage />);
    expect(screen.getByText("04-12-2026")).toBeInTheDocument();
  });

  it("shows the title, trail, details, attachments and timeline", () => {
    render(<ComplaintDetailsPage />);

    expect(screen.getByRole("heading", { name: "Ticket Summary" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View all tickets" })).toHaveAttribute(
      "href",
      "/sem-ui/employee/im/inbox",
    );
    expect(screen.getByText("Ticket No. KA-1")).toBeInTheDocument();
    expect(screen.getByText("Is the Solar System Working?")).toBeInTheDocument();
    expect(screen.getByText("No")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Attachment 1" })).toHaveAttribute("src", "https://cdn/panel.png");
    expect(screen.getByRole("region", { name: "RESOLVED" })).toHaveTextContent("Issue resolved");
    expect(screen.getByRole("button", { name: /Ticket Filed/ })).toBeInTheDocument();
  });

  it("falls back to the ticket's own files when the create step has none", () => {
    mockDetails({ workflowDetails: makeWorkflowDetails({ timeline: [{ performedAction: "RESOLVE", status: "RESOLVED" }] }) });
    render(<ComplaintDetailsPage />);
    expect(screen.getByRole("img", { name: "Attachment 1" })).toHaveAttribute("src", "https://cdn/fallback.png");
  });

  it("gives the complainant a plain Reopen button when reopening is all they can do", async () => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.scrollIntoView ??= () => {};
    mockDetails({ workflowDetails: makeWorkflowDetails({ nextActions: [{ action: "REOPEN", roles: ["COMPLAINANT"] } as never] }) });
    const user = userEvent.setup();
    render(<ComplaintDetailsPage />);

    expect(screen.queryByRole("button", { name: "Take action" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reopen" }));

    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("combobox", { name: /Reason/ }));
    await user.click(screen.getByRole("option", { name: "Not fixed" }));
    await user.type(within(dialog).getByLabelText(/Comments/), "Still not charging");
    await user.click(within(dialog).getByRole("button", { name: "Submit" }));

    expect(mutate).toHaveBeenCalledWith(
      {
        action: "REOPEN",
        input: expect.objectContaining({ comments: "Still not charging", reason: expect.objectContaining({ label: "Not fixed" }) }),
      },
      expect.any(Object),
    );
  });

  it("closes the dialog when someone else actioned the ticket first (409)", async () => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.scrollIntoView ??= () => {};
    mutate.mockImplementation((_variables, options) => options.onError({ response: { status: 409 } }));
    const user = userEvent.setup();
    render(<ComplaintDetailsPage />);

    await user.click(screen.getByRole("button", { name: "Take action" }));
    await user.click(screen.getByRole("menuitem", { name: "Close Ticket" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Submit" }));

    expect(mutate).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("keeps the dialog open with what was entered when the action fails otherwise", async () => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.scrollIntoView ??= () => {};
    mutate.mockImplementation((_variables, options) => options.onError({ response: { status: 500 } }));
    const user = userEvent.setup();
    render(<ComplaintDetailsPage />);

    await user.click(screen.getByRole("button", { name: "Take action" }));
    await user.click(screen.getByRole("menuitem", { name: "Reopen" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("combobox", { name: /Reason/ }));
    await user.click(screen.getByRole("option", { name: "Not fixed" }));
    await user.type(within(dialog).getByLabelText(/Comments/), "Still not charging");
    await user.click(within(dialog).getByRole("button", { name: "Submit" }));

    expect(mutate).toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByLabelText(/Comments/)).toHaveValue("Still not charging");
  });

  it("sends Revise back to the vendor who marked it out of warranty with a spare part", async () => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.scrollIntoView ??= () => {};
    mockDetails({
      workflowDetails: makeWorkflowDetails({
        nextActions: [{ action: "REVISE", roles: ["COMPLAINANT"] } as never],
        processInstances: [
          { action: "OOW_SPARE_PART", assigner: { uuid: "vendor-1" }, state: { state: "OUT_OF_WARRANTY_PENDING_TECH_POC" } },
        ] as never,
      }),
    });
    const user = userEvent.setup();
    render(<ComplaintDetailsPage />);

    await user.click(screen.getByRole("button", { name: "Take action" }));
    await user.click(screen.getByRole("menuitem", { name: /^Revise/ }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Comments/), "Please revise the quotation with the correct spare part cost.");
    await user.click(within(dialog).getByRole("button", { name: "Submit" }));

    expect(mutate).toHaveBeenCalledWith(
      { action: "REVISE", input: expect.objectContaining({ assigneeUuid: "vendor-1" }) },
      expect.any(Object),
    );
  });

  it("lists several actions under Take action and opens the one picked", async () => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.scrollIntoView ??= () => {};
    const user = userEvent.setup();
    render(<ComplaintDetailsPage />);

    await user.click(screen.getByRole("button", { name: "Take action" }));
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["Reopen", "Close Ticket"]);
    await user.click(screen.getByRole("menuitem", { name: "Close Ticket" }));

    expect(screen.getByRole("heading", { name: "Close Ticket" })).toBeInTheDocument();
  });

  it("shows a reviewer the send-backs used, on the card and beside the send-back action", async () => {
    Element.prototype.hasPointerCapture ??= () => false;
    Element.prototype.scrollIntoView ??= () => {};
    const user = userEvent.setup();
    useAuthStore.setState({ user: { uuid: "spoc", roles: [{ code: "COMPLAINT_FACILITATOR_1" }] } });
    mockDetails({
      workflowDetails: makeWorkflowDetails({
        nextActions: [
          { action: "ASSIGN", roles: "COMPLAINT_FACILITATOR_1" },
          { action: "OOS_SEND_BACK", roles: "COMPLAINT_FACILITATOR_1", used: 1, limit: 3 },
        ],
        processInstances: [{ action: "MARK_OUT_OF_SCOPE", state: { state: "OUT_OF_SCOPE" }, assigner: { uuid: "vendor" } }],
      }),
    });
    render(<ComplaintDetailsPage />);

    expect(screen.getByText("Send-backs used").nextElementSibling).toHaveTextContent("1 of 3");
    await user.click(screen.getByRole("button", { name: "Take action" }));
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual([
      "Issue fixed - assign back to vendor",
      "Not out of scope - send back to vendor (1 of 3 used)",
    ]);
  });

  it("offers no action button when the workflow has nothing for this user", () => {
    useAuthStore.setState({ user: { uuid: "u2", roles: [{ code: "VENDOR" }] } });
    render(<ComplaintDetailsPage />);
    expect(screen.queryByRole("button", { name: "Take action" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reopen" })).not.toBeInTheDocument();
  });

  it("covers the screen while an action is being saved", () => {
    vi.mocked(useTicketAction).mockReturnValue({ mutate, isPending: true } as never);
    render(<ComplaintDetailsPage />);
    expect(screen.getByRole("alertdialog", { name: "Updating the ticket" })).toBeInTheDocument();
  });

  it("shows placeholders while loading", () => {
    mockDetails({ complaintDetails: undefined, workflowDetails: undefined, isLoading: true });
    render(<ComplaintDetailsPage />);
    expect(screen.getByRole("heading", { name: "Ticket Summary" })).toBeInTheDocument();
    expect(screen.queryByText("Ticket Details")).not.toBeInTheDocument();
  });

  it("says the ticket wasn't found when it can't be loaded", () => {
    mockDetails({ complaintDetails: undefined, workflowDetails: undefined, isError: true });
    render(<ComplaintDetailsPage />);
    expect(screen.getByText("Ticket not found")).toBeInTheDocument();
  });

  it("says the ticket wasn't found when the URL has no ticket", () => {
    window.history.pushState({}, "", "/sem-ui/employee/im/inbox");
    mockDetails({ complaintDetails: undefined, workflowDetails: undefined });
    render(<ComplaintDetailsPage />);
    expect(screen.getByText("Ticket not found")).toBeInTheDocument();
  });
});
