import { render, screen, within } from "@testing-library/react";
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
vi.mock("../../hooks/use-field-plans", () => ({ useFieldPlans: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { useFieldPlans } from "../../hooks/use-field-plans";
import type { PlanListResult } from "../../types/plan";
import { FieldPlansPage } from "./FieldPlansPage";

const initialAuth = useAuthStore.getState();

function mockPlans(data: PlanListResult | undefined, state: { isLoading?: boolean; isError?: boolean } = {}) {
  vi.mocked(useFieldPlans).mockReturnValue({
    data,
    isLoading: state.isLoading ?? false,
    isError: state.isError ?? false,
  } as unknown as ReturnType<typeof useFieldPlans>);
}

beforeEach(() => {
  mockSearch = { pageOffset: 0 };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  mockPlans({
    plans: [
      {
        id: "f1",
        name: "IN-INS-2026-64",
        activities: [{ name: "Installation" }],
        startDate: "27 November 2026",
        endDate: "27 December 2026",
        status: "ACTIVE",
      },
    ],
    totalCount: 1,
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.clearAllMocks();
});

describe("FieldPlansPage", () => {
  it("lists field plans, each opening its facilities", () => {
    render(<FieldPlansPage />);

    expect(screen.getByRole("heading", { name: "Field Plans" })).toBeInTheDocument();
    // The table and the phone cards both render; CSS shows one per screen width.
    const table = screen.getByRole("table");
    expect(within(table).getByRole("link", { name: "IN-INS-2026-64" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/field-plans\/f1\/facilities$/),
    );
    expect(within(table).getByText("Installation")).toBeInTheDocument();
  });

  it("searches with the URL's text and page", () => {
    mockSearch = { search: "Bihar", pageOffset: 10 };

    render(<FieldPlansPage />);

    expect(useFieldPlans).toHaveBeenCalledWith({ searchText: "Bihar", pageOffset: 10, pageSize: 10 });
    expect(screen.getByRole("searchbox", { name: "Search Field Plan" })).toHaveValue("Bihar");
  });

  it("enables Clear Search only once there is text", () => {
    render(<FieldPlansPage />);

    expect(screen.getByRole("button", { name: "Clear Search" })).toBeDisabled();
  });

  it("says when no field plan matches", () => {
    mockPlans({ plans: [], totalCount: 0 });

    render(<FieldPlansPage />);

    expect(screen.getByText("No field plans found")).toBeInTheDocument();
  });

  it("shows nothing to a user without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [] } });

    const { container } = render(<FieldPlansPage />);

    expect(container).toBeEmptyDOMElement();
  });
});
