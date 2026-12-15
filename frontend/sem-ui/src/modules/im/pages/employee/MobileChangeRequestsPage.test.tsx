import { useAuthStore } from "@/shared";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
}));
vi.mock("../../hooks/use-mobile-change-queue", () => ({ useMobileChangeQueue: vi.fn() }));
vi.mock("../../hooks/use-mobile-change-decision", () => ({ useMobileChangeDecision: vi.fn() }));
vi.mock("@/ui", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/ui")>();
  return { ...actual, toast: { success: vi.fn(), error: vi.fn() } };
});

import { toast } from "@/ui";
import { useMobileChangeDecision } from "../../hooks/use-mobile-change-decision";
import { useMobileChangeQueue } from "../../hooks/use-mobile-change-queue";
import { MobileChangeRequestsPage } from "./MobileChangeRequestsPage";

const crm = { uuid: "u1", roles: [{ code: "COMPLAINT_ASSESSOR" }] };
const pendingRequest = {
  id: "r1",
  userName: "Ravi Kumar",
  facilityName: "PHC Hosakote",
  currentMobileNumber: "9845012345",
  newMobileNumber: "9741122334",
  status: "PENDING",
  createdTime: new Date(2026, 11, 9).getTime(),
  isPending: true,
};
const rejectedRequest = {
  id: "r2",
  userName: "Asha Devi",
  facilityName: "Sub Centre Hoskote",
  currentMobileNumber: "9449822110",
  newMobileNumber: "6362190088",
  status: "REJECTED",
  comment: "Duplicate request",
  actionTime: new Date(2026, 11, 5).getTime(),
  isPending: false,
};

const mutate = vi.fn();
const refetch = vi.fn();

function queue(overrides: Partial<ReturnType<typeof useMobileChangeQueue>> = {}) {
  vi.mocked(useMobileChangeQueue).mockReturnValue({
    data: { requests: [pendingRequest, rejectedRequest], totalCount: 2 },
    isLoading: false,
    isError: false,
    refetch,
    ...overrides,
  });
}

beforeEach(() => {
  useAuthStore.setState({ user: crm });
  vi.mocked(useMobileChangeDecision).mockReturnValue({ mutate, isPending: false } as never);
  queue();
});

afterEach(() => {
  useAuthStore.setState({ user: null });
  vi.clearAllMocks();
});

/** The desktop table; the phone cards render the same rows hidden by CSS. */
function table() {
  return within(screen.getByRole("table"));
}

describe("MobileChangeRequestsPage", () => {
  it("opens on the Pending tab, first page of 10, and shows the total", () => {
    render(<MobileChangeRequestsPage />);

    expect(useMobileChangeQueue).toHaveBeenLastCalledWith(
      { status: ["PENDING"], limit: 10, offset: 0 },
      { enabled: true },
    );
    expect(screen.getByRole("tab", { name: "Pending" })).toHaveAttribute("aria-selected", "true");
    // TopBar renders its actions twice, beside the title on desktop and the trail on phones.
    expect(screen.getAllByText("Total: 2").length).toBeGreaterThan(0);
  });

  it("lists each request with its facility, numbers and status", () => {
    render(<MobileChangeRequestsPage />);

    expect(table().getByText("09 Dec 2026")).toBeInTheDocument();
    expect(table().getByText("PHC Hosakote")).toBeInTheDocument();
    expect(table().getByText("+91 9845012345")).toBeInTheDocument();
    expect(table().getByText("+91 9741122334")).toBeInTheDocument();
    expect(table().getByText("Pending")).toBeInTheDocument();
  });

  it("shows Approve / Reject on a pending request and the remark on a decided one", () => {
    render(<MobileChangeRequestsPage />);

    const [, pendingRow, rejectedRow] = table().getAllByRole("row");
    expect(within(pendingRow).getByRole("button", { name: "Approve" })).toBeInTheDocument();
    expect(within(pendingRow).getByRole("button", { name: "Reject" })).toBeInTheDocument();
    expect(within(rejectedRow).queryByRole("button")).not.toBeInTheDocument();
    expect(within(rejectedRow).getByText("Duplicate request")).toBeInTheDocument();
    expect(within(rejectedRow).getByText("Decided on 05 Dec 2026")).toBeInTheDocument();
  });

  it("searches without a status filter on All, from the first page", async () => {
    const user = userEvent.setup();
    render(<MobileChangeRequestsPage />);

    await user.click(screen.getByRole("tab", { name: "All" }));

    expect(useMobileChangeQueue).toHaveBeenLastCalledWith(
      { status: undefined, limit: 10, offset: 0 },
      { enabled: true },
    );
    expect(table().getByText("Action / Remark")).toBeInTheDocument();
  });

  it("approves through the dialog and confirms with a toast", async () => {
    const user = userEvent.setup();
    mutate.mockImplementation((_input, { onSuccess }) => onSuccess());
    render(<MobileChangeRequestsPage />);

    await user.click(table().getByRole("button", { name: "Approve" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Comment (optional)"), "Verified");
    await user.click(within(dialog).getByRole("button", { name: "Approve" }));

    expect(mutate).toHaveBeenCalledWith(
      { decision: "APPROVE", id: "r1", comment: "Verified" },
      expect.any(Object),
    );
    expect(toast.success).toHaveBeenCalledWith(
      "Request approved. The registered mobile number has been updated",
      { duration: 5000 },
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows why a decision failed, e.g. another CRM got there first", async () => {
    const user = userEvent.setup();
    mutate.mockImplementation((_input, { onError }) =>
      onError({ response: { data: { Errors: [{ code: "MOBILE_CHANGE_REQUEST_NOT_PENDING" }] } } }),
    );
    render(<MobileChangeRequestsPage />);

    await user.click(table().getByRole("button", { name: "Reject" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Comment/), "Wrong number");
    await user.click(within(dialog).getByRole("button", { name: "Reject" }));

    expect(mutate).toHaveBeenCalledWith(
      { decision: "REJECT", id: "r1", comment: "Wrong number" },
      expect.any(Object),
    );
    expect(toast.error).toHaveBeenCalledWith("This request has already been processed", { duration: 5000 });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows the tab's empty message", () => {
    queue({ data: { requests: [], totalCount: 0 } });
    render(<MobileChangeRequestsPage />);

    expect(screen.getByText("No pending requests")).toBeInTheDocument();
  });

  it("offers Retry when the list fails to load", async () => {
    const user = userEvent.setup();
    queue({ data: undefined, isError: true });
    render(<MobileChangeRequestsPage />);

    expect(screen.getByText("Could not load the requests. Please try again")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(refetch).toHaveBeenCalled();
  });

  it("steps back a page when the current page comes back empty", async () => {
    const user = userEvent.setup();
    queue({ data: { requests: [pendingRequest, rejectedRequest], totalCount: 12 } });
    const { rerender } = render(<MobileChangeRequestsPage />);

    await user.click(screen.getByRole("button", { name: "2" }));
    expect(useMobileChangeQueue).toHaveBeenLastCalledWith(
      { status: ["PENDING"], limit: 10, offset: 10 },
      { enabled: true },
    );

    queue({ data: { requests: [], totalCount: 10 } });
    act(() => rerender(<MobileChangeRequestsPage />));

    expect(useMobileChangeQueue).toHaveBeenLastCalledWith(
      { status: ["PENDING"], limit: 10, offset: 0 },
      { enabled: true },
    );
  });
});
