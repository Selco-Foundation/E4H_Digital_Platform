import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
let mockSearch: Record<string, unknown> = { pageOffset: 0 };

// TopBar's language switcher reads the languages from MDMS; these tests render without a QueryClient.
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useLanguages: () => [{ code: "en_IN", label: "English", nativeLabel: "English" }],
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
  useParams: () => ({ configurationId: "c1" }),
  useSearch: () => mockSearch,
  Link: ({ to, children, search: _search, ...rest }: { to: string; search?: unknown; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-amc-configurations", () => ({ useAmcConfigurationItem: vi.fn() }));
vi.mock("../../hooks/use-amc-visits", () => ({ useAmcVisits: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { useAmcConfigurationItem } from "../../hooks/use-amc-configurations";
import { useAmcVisits } from "../../hooks/use-amc-visits";
import type { AmcVisitListResult } from "../../types/amc-visit";
import { AmcVisitsPage } from "./AmcVisitsPage";

const initialAuth = useAuthStore.getState();

function mockVisits(data: AmcVisitListResult | undefined, state: { isPending?: boolean; isError?: boolean } = {}) {
  vi.mocked(useAmcVisits).mockReturnValue({
    data,
    isPending: state.isPending ?? false,
    isError: state.isError ?? false,
  } as unknown as ReturnType<typeof useAmcVisits>);
}

function mockConfiguration(facilityName: string | null) {
  vi.mocked(useAmcConfigurationItem).mockReturnValue({
    data: facilityName ? { id: "c1", facilityName } : null,
    isLoading: false,
    isSuccess: true,
    isError: false,
  } as unknown as ReturnType<typeof useAmcConfigurationItem>);
}

function navigatedSearch(prev: object = { pageOffset: 0 }) {
  const { search } = mockNavigate.mock.calls.at(-1)![0] as { search: (value: object) => object };
  return search(prev);
}

beforeEach(() => {
  mockSearch = { pageOffset: 0 };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  mockConfiguration("PHC Hosur");
  mockVisits({
    visits: [
      {
        id: "v1",
        facilityName: "PHC Hosur",
        district: "KA_BLR",
        block: "KA_BLR_ANK",
        assignedTo: "Ravi",
        status: "PENDING_APPROVAL",
      },
    ],
    totalCount: 15,
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("AmcVisitsPage", () => {
  it("names the facility and lists its visits, each opening its details", () => {
    render(<AmcVisitsPage />);

    expect(screen.getByRole("heading", { name: "PHC Hosur" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "AMCs" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/amc-configurations$/),
    );
    // The table and the phone cards both render; CSS shows one per screen width.
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Health Facility",
      "Block",
      "District",
      "Assigned To",
      "Status",
    ]);
    expect(within(table).getByRole("link", { name: "PHC Hosur" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/amc-configurations\/c1\/visits\/v1\/details$/),
    );
    const row = within(table).getAllByRole("row")[1];
    for (const text of ["KA_BLR_ANK", "KA_BLR", "Ravi", "Pending Approval"]) {
      expect(within(row).getByText(text)).toBeInTheDocument();
    }
  });

  it("shows every visit until a status is picked, with nothing to clear", () => {
    render(<AmcVisitsPage />);

    expect(screen.getByRole("button", { name: /^Filters/ })).toHaveTextContent(/^Filters$/);
    expect(useAmcVisits).toHaveBeenCalledWith({
      configurationId: "c1",
      statuses: [],
      searchText: undefined,
      pageOffset: 0,
      pageSize: 10,
    });
    expect(screen.getByRole("button", { name: "clear all filters" })).toBeDisabled();
  });

  it("searches with the URL's statuses, text and page, and clearing goes back to every visit", () => {
    mockSearch = { search: "PHC", pageOffset: 10, status: ["APPROVED", "EXPIRED"] };

    render(<AmcVisitsPage />);

    expect(useAmcVisits).toHaveBeenCalledWith({
      configurationId: "c1",
      statuses: ["APPROVED", "EXPIRED"],
      searchText: "PHC",
      pageOffset: 10,
      pageSize: 10,
    });
    fireEvent.click(screen.getByRole("button", { name: "clear all filters" }));
    expect(navigatedSearch(mockSearch)).toEqual({ search: "PHC", pageOffset: 0, status: undefined });
  });

  it("moves to the next page in the URL", () => {
    render(<AmcVisitsPage />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    expect(navigatedSearch()).toEqual({ pageOffset: 10 });
  });

  it("says when no visit matches", () => {
    mockVisits({ visits: [], totalCount: 0 });

    render(<AmcVisitsPage />);

    expect(screen.getByText("No visits found")).toBeInTheDocument();
  });

  it("says when the AMC doesn't exist", () => {
    mockConfiguration(null);

    render(<AmcVisitsPage />);

    expect(screen.getByText("No AMCs found")).toBeInTheDocument();
  });

  it("shows nothing to a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    const { container } = render(<AmcVisitsPage />);

    expect(container).toBeEmptyDOMElement();
  });
});
