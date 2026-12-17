import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { InstallationPlansRouteSearch } from "../../routes";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearchState: InstallationPlansRouteSearch = { pageOffset: 0 };

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useSearch: () => mockSearchState,
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-installation-plans", () => ({ useInstallationPlans: vi.fn() }));

import { useAuthStore } from "@/shared";
import { useInstallationPlans } from "../../hooks/use-installation-plans";
import { IR_REVIEWER_ROLE } from "../../utils/access";
import { InstallationPlanInbox } from "./InstallationPlanInbox";

const initialAuth = useAuthStore.getState();

function mockPlans(state: Record<string, unknown>) {
  vi.mocked(useInstallationPlans).mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
    ...state,
  } as unknown as ReturnType<typeof useInstallationPlans>);
}

function applySearchUpdate(): InstallationPlansRouteSearch {
  const { search } = mockNavigate.mock.calls.at(-1)![0] as {
    search: (prev: InstallationPlansRouteSearch) => InstallationPlansRouteSearch;
  };
  return search(mockSearchState);
}

beforeEach(() => {
  mockSearchState = { pageOffset: 0 };
  mockNavigate.mockClear();
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: IR_REVIEWER_ROLE }] } });
  mockPlans({
    data: {
      plans: [
        {
          id: "a1",
          name: "IN-INS-2027-27",
          activityType: "Installation",
          facilitiesCount: 4,
          startDate: "11/30/2026",
          endDate: "02/25/2027",
          completionRate: 0,
          pendingReviewCount: 4,
          statusCounts: {},
        },
      ],
      totalCount: 25,
    },
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("InstallationPlanInbox", () => {
  it("lists the plans under the title and breadcrumb", () => {
    render(<InstallationPlanInbox />);

    expect(screen.getByRole("heading", { name: "Installation Plans" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Overview" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "IN-INS-2027-27" })).toBeInTheDocument();
  });

  it("asks for the page and search kept in the URL, 10 plans a page", () => {
    mockSearchState = { search: "INS", pageOffset: 20 };

    render(<InstallationPlanInbox />);

    expect(useInstallationPlans).toHaveBeenCalledWith({ searchText: "INS", pageOffset: 20, pageSize: 10 });
  });

  it("has no Items per Page control", () => {
    render(<InstallationPlanInbox />);

    // label → its group → the shared Pagination → the page's wrapper that hides the group.
    expect(screen.getByText("Items per Page").parentElement?.parentElement?.parentElement).toHaveClass(
      "[&_div:has(>label[for=pagination-page-size])]:hidden",
    );
  });

  it("goes to the next page through the URL", async () => {
    render(<InstallationPlanInbox />);

    await userEvent.click(screen.getByRole("button", { name: "2" }));

    expect(applySearchUpdate()).toEqual({ pageOffset: 10 });
  });

  it("starts a new search from the first page", async () => {
    mockSearchState = { pageOffset: 20 };
    render(<InstallationPlanInbox />);

    await userEvent.type(screen.getByLabelText("Search Installation Plan"), "INS{Enter}");

    expect(applySearchUpdate()).toEqual({ search: "INS", pageOffset: 0 });
  });

  it("says when there are no plans, or when they could not load", () => {
    mockPlans({ data: { plans: [], totalCount: 0 } });
    const { unmount } = render(<InstallationPlanInbox />);
    expect(screen.getByText("No installation plans found")).toBeInTheDocument();
    unmount();

    mockPlans({ isError: true });
    render(<InstallationPlanInbox />);
    expect(screen.getByText("Unable to load results")).toBeInTheDocument();
  });

  it("renders nothing for a user without the reviewer role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: "COMPLAINANT" }] } });

    const { container } = render(<InstallationPlanInbox />);

    expect(container).toBeEmptyDOMElement();
  });
});
