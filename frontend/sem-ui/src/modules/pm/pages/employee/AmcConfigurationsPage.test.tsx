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
  useSearch: () => mockSearch,
  Link: ({ to, children, search: _search, ...rest }: { to: string; search?: unknown; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../../hooks/use-amc-configurations", () => ({ useAmcConfigurations: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { useAmcConfigurations } from "../../hooks/use-amc-configurations";
import type { AmcConfigurationListResult } from "../../types/amc-plan";
import { AmcConfigurationsPage } from "./AmcConfigurationsPage";

const initialAuth = useAuthStore.getState();

function mockConfigurations(
  data: AmcConfigurationListResult | undefined,
  state: { isLoading?: boolean; isError?: boolean } = {},
) {
  vi.mocked(useAmcConfigurations).mockReturnValue({
    data,
    isLoading: state.isLoading ?? false,
    isError: state.isError ?? false,
  } as unknown as ReturnType<typeof useAmcConfigurations>);
}

beforeEach(() => {
  mockSearch = { pageOffset: 0 };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  mockConfigurations({
    configurations: [
      {
        id: "c1",
        facilityName: "PHC Hosur",
        facilityId: "F-001",
        projectName: "KA Solar",
        assetTypes: [{ name: "Solar Panel" }, { name: "Battery" }],
        durationMonths: "12",
        visitFrequencyMonths: "3",
        startDate: "05 January 2026",
        status: "ACTIVE",
      },
    ],
    totalCount: 25,
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("AmcConfigurationsPage", () => {
  it("lists each facility under AMC with its project, asset types, dates and status, opening its visits", () => {
    render(<AmcConfigurationsPage />);

    expect(screen.getByRole("heading", { name: "AMCs" })).toBeInTheDocument();
    // The table and the phone cards both render; CSS shows one per screen width.
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual([
      "Health Facility",
      "Health Facility ID",
      "Project Name",
      "Asset Types",
      "Start Date",
      "Duration (Months)",
      "Visit Frequency (Months)",
      "Status",
    ]);
    expect(within(table).getByRole("link", { name: "PHC Hosur" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/amc-configurations\/c1\/visits$/),
    );
    const row = within(table).getAllByRole("row")[1];
    for (const text of ["F-001", "KA Solar", "Solar Panel", "Battery", "05 January 2026", "12", "3", "Active"]) {
      expect(within(row).getByText(text)).toBeInTheDocument();
    }
  });

  it("searches with the URL's text and page, 10 at a time", () => {
    mockSearch = { search: "KA-2626", pageOffset: 10 };

    render(<AmcConfigurationsPage />);

    expect(useAmcConfigurations).toHaveBeenCalledWith({ searchText: "KA-2626", pageOffset: 10, pageSize: 10 });
    expect(screen.getByRole("searchbox", { name: "Search Facility or Project" })).toHaveValue("KA-2626");
  });

  it("enables Clear Search only once there is text", () => {
    render(<AmcConfigurationsPage />);
    expect(screen.getByRole("button", { name: "Clear Search" })).toBeDisabled();
  });

  it("moves to the next page in the URL", () => {
    render(<AmcConfigurationsPage />);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));

    const { search } = mockNavigate.mock.calls[0][0] as { search: (prev: object) => object };
    expect(search({ pageOffset: 0 })).toEqual({ pageOffset: 10 });
  });

  it("says when there are no AMCs", () => {
    mockConfigurations({ configurations: [], totalCount: 0 });

    render(<AmcConfigurationsPage />);

    expect(screen.getByText("No AMCs found")).toBeInTheDocument();
  });

  it("says when the list can't be loaded", () => {
    mockConfigurations(undefined, { isError: true });

    render(<AmcConfigurationsPage />);

    expect(screen.getByText("Unable to load results")).toBeInTheDocument();
  });

  it("shows nothing to a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    const { container } = render(<AmcConfigurationsPage />);

    expect(container).toBeEmptyDOMElement();
  });
});
