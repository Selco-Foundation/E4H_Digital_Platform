import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InboxRouteSearch } from "../../routes";
import type { InboxDataResult, InboxRow } from "../../types/inbox";

const mockNavigate = vi.fn();
let mockSearchState: InboxRouteSearch = { pageOffset: 0, pageSize: 10 };

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useSearch: () => mockSearchState,
  Link: ({
    to,
    children,
    onClick,
    ...rest
  }: {
    to: string;
    children: React.ReactNode;
    onClick?: (event: React.MouseEvent) => void;
  }) => (
    <a href={to} onClick={onClick} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("../../hooks/use-im-inbox-summary", () => ({ useImInboxData: vi.fn() }));
vi.mock("../../hooks/use-inbox-filter-options", () => ({ useInboxFilterOptions: vi.fn() }));
vi.mock("../../hooks/use-facility-filter-options", () => ({ useFacilityFilterOptions: vi.fn() }));

import { useAuthStore } from "@/shared";
import { useImInboxData } from "../../hooks/use-im-inbox-summary";
import { useFacilityFilterOptions } from "../../hooks/use-facility-filter-options";
import { useInboxFilterOptions } from "../../hooks/use-inbox-filter-options";
import { InboxPage } from "./InboxPage";

const COMPLAINANT = { uuid: "user-1", roles: [{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }] };
const CRM_USER = { uuid: "user-2", roles: [{ code: "EMPLOYEE" }, { code: "COMPLAINT_ASSESSOR" }] };

function makeRow(overrides: Partial<InboxRow> = {}): InboxRow {
  return {
    incidentId: "KA-1",
    incidentType: "Battery",
    status: "PENDINGRESOLUTION",
    sla: "3",
    tenantId: "ka",
    potentialDuplicate: false,
    ...overrides,
  };
}

function mockInbox(data: Partial<InboxDataResult> = {}, state: Record<string, unknown> = {}) {
  vi.mocked(useImInboxData).mockReturnValue({
    data: { combinedRes: [makeRow()], total: 1, statusArray: [], ...data },
    isLoading: false,
    isError: false,
    ...state,
  } as never);
}

/** The search object the page's last navigate call would produce from `prev`. */
function lastNavigatedSearch(prev: InboxRouteSearch = { pageOffset: 10, pageSize: 10 }) {
  const lastCall = mockNavigate.mock.calls.at(-1)![0];
  return lastCall.search(prev) as InboxRouteSearch;
}

beforeEach(() => {
  mockSearchState = { pageOffset: 0, pageSize: 10 };
  mockNavigate.mockReset();
  mockNavigate.mockReturnValue(Promise.resolve());
  useAuthStore.setState({ user: COMPLAINANT, accessToken: "token-1", employeeTenantId: "ka" });
  mockInbox();
  const option = (value: string) => ({ value, label: value });
  vi.mocked(useInboxFilterOptions).mockReturnValue({
    states: [option("KA")],
    districts: [option("BIDAR"), option("BAGALKOT")],
    blocks: [option("B1"), option("B2")],
    grants: [{ boundary: "KA", boundaryType: "State" }],
    isLoading: false,
    hierarchy: {
      districts: [
        { code: "BIDAR", parentCode: "KA" },
        { code: "BAGALKOT", parentCode: "KA" },
      ],
      blocks: [
        { code: "B1", parentCode: "BAGALKOT" },
        { code: "B2", parentCode: "BIDAR" },
      ],
      facilities: [
        { code: "F1", parentCode: "B1" },
        { code: "F2", parentCode: "B2" },
      ],
    },
  });
  vi.mocked(useFacilityFilterOptions).mockReturnValue({
    options: [option("F1"), option("F2")],
    hasMore: false,
    isLoading: false,
    isLoadingMore: false,
    isError: false,
    loadMore: vi.fn(),
  });
});

afterEach(() => {
  useAuthStore.setState({ accessToken: null, employeeTenantId: null, user: null });
});

describe("InboxPage", () => {
  it.each([
    ["an end user", COMPLAINANT],
    ["a CRM user", CRM_USER],
  ])("shows %s only the Figma columns", (_, user) => {
    useAuthStore.setState({ user });
    render(<InboxPage />);

    expect(screen.getByRole("heading", { name: "All Tickets" })).toBeInTheDocument();
    for (const header of ["Ticket No.", "Component", "Current Status", "Days Pending for Resolution"]) {
      expect(screen.getAllByText(header).length).toBeGreaterThan(0);
    }
    for (const header of ["Sub Type", "Facility", "Current Owner", "SLA Days Remaining"]) {
      expect(screen.queryByText(header)).not.toBeInTheDocument();
    }
    expect(screen.getAllByText("KA-1").length).toBeGreaterThan(0);
  });

  it("shows a loading skeleton while the inbox is loading", () => {
    mockInbox({}, { data: undefined, isLoading: true });
    render(<InboxPage />);
    expect(document.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();
  });

  it("says so when there are no tickets", () => {
    mockInbox({ combinedRes: [], total: 0 });
    render(<InboxPage />);
    expect(screen.getByText("No Tickets Found")).toBeInTheDocument();
  });

  it("links Raise Ticket to ticket creation for a complainant", () => {
    render(<InboxPage />);
    // TopBar renders its actions twice, beside the title on desktop and the trail on phones.
    for (const link of screen.getAllByRole("link", { name: /Raise Ticket/ })) {
      expect(link).toHaveAttribute("href", "/sem-ui/employee/im/incident/create");
    }
  });

  it("hides Raise Ticket from a role that cannot raise tickets", () => {
    useAuthStore.setState({ user: CRM_USER });
    render(<InboxPage />);
    expect(screen.queryByRole("link", { name: /Raise Ticket/ })).not.toBeInTheDocument();
  });

  it("opens a facility user on By Me and switches reporter type from page one", async () => {
    const user = userEvent.setup();
    render(<InboxPage />);

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["By Me", "By CRM", "By RMS"]);
    expect(screen.getByRole("tab", { name: "By Me" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("tab", { name: "By RMS" }));

    const next = lastNavigatedSearch();
    expect(next.pageOffset).toBe(0);
    expect(next.filter?.pgrQuery?.reporterType).toBe("RMS");
  });

  it("shows the reporter tab picked in the URL and lets it be cleared", () => {
    mockSearchState = { pageOffset: 0, pageSize: 10, filter: { pgrQuery: { reporterType: "CRM" } } };
    render(<InboxPage />);

    expect(screen.getByRole("tab", { name: "By CRM" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("button", { name: /clear all filters/i })).toBeEnabled();
  });

  it("opens CRM on assigned-to-me, without reporter tabs", async () => {
    useAuthStore.setState({ user: CRM_USER });
    const user = userEvent.setup();
    render(<InboxPage />);

    expect(screen.queryByRole("tab", { name: "By Me" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Assigned to me" })).toHaveAttribute("aria-selected", "true");
    await user.click(screen.getByRole("tab", { name: "All" }));
    expect(lastNavigatedSearch().filter?.wfFilters?.assignedToMe).toBe(false);
  });

  it("gives a facility user the Status filter only", () => {
    vi.mocked(useInboxFilterOptions).mockClear();
    render(<InboxPage />);
    expect(screen.getByRole("button", { name: "Status" })).toBeInTheDocument();
    expect(screen.queryByText("Filters")).not.toBeInTheDocument();
    expect(useInboxFilterOptions).not.toHaveBeenCalled();
  });

  it("gives other roles the Filters popover: boundaries and status only", async () => {
    useAuthStore.setState({ user: CRM_USER });
    const user = userEvent.setup();
    render(<InboxPage />);

    expect(screen.queryByRole("button", { name: "Status" })).not.toBeInTheDocument();
    await user.click(screen.getByText("Filters"));
    const popover = screen.getByRole("dialog");
    expect(within(popover).getAllByRole("button").map((button) => button.textContent)).toEqual([
      "State",
      "District",
      "Block",
      "Facility",
      "Status",
    ]);
    await user.click(within(popover).getByRole("button", { name: "District" }));
    await user.click(within(popover).getByText("BAGALKOT"));

    expect(lastNavigatedSearch().filter?.pgrQuery?.district).toBe("BAGALKOT");
  });

  it("takes several districts, keeping the picks below that still fit", async () => {
    useAuthStore.setState({ user: CRM_USER });
    mockSearchState = {
      pageOffset: 0,
      pageSize: 10,
      filter: { pgrQuery: { district: "BAGALKOT", block: "B1", facility: "F1", applicationStatus: "RESOLVED" } },
    };
    const user = userEvent.setup();
    render(<InboxPage />);

    expect(screen.getByText("Filters (4)")).toBeInTheDocument();
    await user.click(screen.getByText("Filters (4)"));
    const popover = await screen.findByRole("dialog");
    await user.click(within(popover).getByRole("button", { name: /^District/ }));
    await user.click(within(popover).getByRole("checkbox", { name: "BIDAR" }));

    expect(lastNavigatedSearch().filter?.pgrQuery).toEqual({
      district: "BAGALKOT,BIDAR",
      block: "B1",
      facility: "F1",
      applicationStatus: "RESOLVED",
    });
  });

  it("drops the block and facility under a district that is unticked", async () => {
    useAuthStore.setState({ user: CRM_USER });
    mockSearchState = {
      pageOffset: 0,
      pageSize: 10,
      filter: { pgrQuery: { district: "BAGALKOT,BIDAR", block: "B1,B2", facility: "F1,F2" } },
    };
    const user = userEvent.setup();
    render(<InboxPage />);

    await user.click(screen.getByText("Filters (3)"));
    const popover = await screen.findByRole("dialog");
    await user.click(within(popover).getByRole("button", { name: /^District/ }));
    await user.click(within(popover).getByRole("checkbox", { name: "BAGALKOT" }));

    expect(lastNavigatedSearch().filter?.pgrQuery).toEqual({ district: "BIDAR", block: "B2", facility: "F2" });
  });

  it("lists blocks and facilities before any parent is picked", async () => {
    useAuthStore.setState({ user: CRM_USER });
    const user = userEvent.setup();
    render(<InboxPage />);

    await user.click(screen.getByText("Filters"));
    const popover = await screen.findByRole("dialog");
    await user.click(within(popover).getByRole("button", { name: "Block" }));
    expect(within(popover).getByRole("checkbox", { name: "B2" })).toBeInTheDocument();
    await user.click(within(popover).getByRole("button", { name: "Facility" }));
    expect(within(popover).getByRole("checkbox", { name: "F2" })).toBeInTheDocument();
  });

  it("lists a ticked facility first even before its page is loaded", async () => {
    useAuthStore.setState({ user: CRM_USER });
    mockSearchState = { pageOffset: 0, pageSize: 10, filter: { pgrQuery: { facility: "F9" } } };
    const user = userEvent.setup();
    render(<InboxPage />);

    await user.click(screen.getByText("Filters (1)"));
    const popover = await screen.findByRole("dialog");
    await user.click(within(popover).getByRole("button", { name: /^Facility/ }));

    const boxes = within(popover).getAllByRole("checkbox");
    expect(boxes).toHaveLength(3);
    expect(boxes[0]).toBeChecked();
  });

  it("filters on every status behind the picked Status option", async () => {
    const user = userEvent.setup();
    mockInbox({ statusArray: [{ statusid: "PENDINGFORASSIGNMENT_THEFT", count: 2 }] });
    render(<InboxPage />);

    await user.click(screen.getByRole("button", { name: "Status" }));
    // The count sits beside the name, never cut off with it.
    const option = screen.getByTitle("PENDINGFORASSIGNMENT (2)");
    expect(within(option).getByText("(2)")).toBeInTheDocument();
    await user.click(within(option).getByText("PENDINGFORASSIGNMENT"));

    expect(lastNavigatedSearch().filter?.pgrQuery?.applicationStatus).toBe(
      "PENDINGFORASSIGNMENT,PENDINGFORASSIGNMENT_THEFT,PENDINGFORASSIGNMENT_RMS_DEVICE",
    );
  });

  it("finds tickets whatever case the ticket number is typed in", () => {
    mockSearchState = { pageOffset: 0, pageSize: 10, search: "ka-31" };
    render(<InboxPage />);

    expect(useImInboxData).toHaveBeenLastCalledWith(expect.objectContaining({ applicationNumber: "KA-31" }));
  });

  it("searches by ticket number once typing settles", async () => {
    const user = userEvent.setup();
    render(<InboxPage />);

    await user.type(screen.getByLabelText("Search by ticket number"), "KA-9");

    await waitFor(() => expect(lastNavigatedSearch()).toMatchObject({ search: "KA-9", pageOffset: 0 }));
  });

  it("clears the search and filters together", async () => {
    const user = userEvent.setup();
    mockSearchState = {
      pageOffset: 0,
      pageSize: 10,
      search: "KA-1",
      filter: { pgrQuery: { applicationStatus: "RESOLVED" } },
    };
    render(<InboxPage />);

    await user.click(screen.getByRole("button", { name: "clear all filters" }));

    const next = lastNavigatedSearch(mockSearchState);
    expect(next.filter).toBeUndefined();
    expect(next.search).toBeUndefined();
  });

  it("disables clear all filters when nothing is filtered", () => {
    render(<InboxPage />);
    expect(screen.getByRole("button", { name: "clear all filters" })).toBeDisabled();
  });

  it("requests the next page through navigate when Next is clicked", async () => {
    const user = userEvent.setup();
    mockInbox({ total: 25 });
    render(<InboxPage />);

    await user.click(screen.getByText("Next"));

    expect(lastNavigatedSearch({ pageOffset: 0, pageSize: 10 })).toMatchObject({ pageOffset: 10 });
  });

  it("lists as many tickets a page as the link's page size", () => {
    mockSearchState = { pageOffset: 0, pageSize: 20 };
    mockInbox({ total: 25 });
    render(<InboxPage />);

    expect(useImInboxData).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 20, offset: 0 }));
    expect(screen.getByLabelText("Items per Page")).toHaveValue("20");
  });

  it("falls back to 10 a page when the link's page size isn't one the picker offers", () => {
    mockSearchState = { pageOffset: 0, pageSize: 7 };
    mockInbox({ total: 25 });
    render(<InboxPage />);

    expect(useImInboxData).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 10 }));
    expect(screen.getByLabelText("Items per Page")).toHaveValue("10");
  });

  it("changes the page size from the first page when Items per Page is changed", async () => {
    const user = userEvent.setup();
    mockInbox({ total: 25 });
    render(<InboxPage />);

    await user.selectOptions(screen.getByLabelText("Items per Page"), "50");

    expect(lastNavigatedSearch({ pageOffset: 10, pageSize: 10 })).toMatchObject({ pageSize: 50, pageOffset: 0 });
  });

  it("opens a ticket's details when its row is clicked", async () => {
    const user = userEvent.setup();
    render(<InboxPage />);

    const table = screen.getByRole("table");
    await user.click(within(table).getByText("Battery"));

    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/sem-ui/employee/im/complaint/details/KA-1/ka",
    });
  });
});
