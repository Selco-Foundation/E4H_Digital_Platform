import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectsRouteSearch } from "../../routes";

const mockNavigate = vi.fn((_opts: unknown) => Promise.resolve());
const DEFAULT_SEARCH: ProjectsRouteSearch = { pageOffset: 0, sortDir: "DESC" };
let mockSearchState: ProjectsRouteSearch = DEFAULT_SEARCH;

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
vi.mock("../../hooks/use-projects", () => ({ useProjects: vi.fn() }));

import { PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { useProjects } from "../../hooks/use-projects";
import { MyProjectsPage } from "./MyProjectsPage";

const initialAuth = useAuthStore.getState();

function mockProjects(state: Record<string, unknown>) {
  vi.mocked(useProjects).mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
    ...state,
  } as unknown as ReturnType<typeof useProjects>);
}

function applySearchUpdate(): ProjectsRouteSearch {
  const { search } = mockNavigate.mock.calls.at(-1)![0] as {
    search: (prev: ProjectsRouteSearch) => ProjectsRouteSearch;
  };
  return search(mockSearchState);
}

beforeEach(() => {
  mockSearchState = DEFAULT_SEARCH;
  mockNavigate.mockClear();
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: PROJECT_MANAGER_ROLE }] } });
  mockProjects({
    data: {
      projects: [
        {
          id: "p1",
          name: "KA-2026-01",
          stateCode: "KA",
          projectType: "Solar",
          startDate: "01 February 2026",
          endDate: "31 December 2026",
          status: "DRAFT",
          healthFacilitiesCount: 12,
        },
      ],
      totalCount: 25,
    },
  });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("MyProjectsPage", () => {
  it("lists the projects under the title, with New Project in the top bar", () => {
    render(<MyProjectsPage />);

    expect(screen.getByRole("heading", { name: "My Projects" })).toBeInTheDocument();
    // The top bar renders its actions once per layout (desktop and phone).
    for (const link of screen.getAllByRole("link", { name: "New Project" })) {
      expect(link).toHaveAttribute("href", expect.stringMatching(/\/employee\/pm\/project\/create$/));
    }
    const table = screen.getByRole("table");
    expect(within(table).getByRole("link", { name: "KA-2026-01" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/project\/p1\/field-plans$/),
    );
    expect(within(table).getByText("Draft")).toBeInTheDocument();
  });

  it("asks for the search, page and sort kept in the URL, 10 projects a page", () => {
    mockSearchState = { search: "KA", pageOffset: 20, sortBy: "endDate", sortDir: "ASC" };

    render(<MyProjectsPage />);

    expect(useProjects).toHaveBeenCalledWith({
      searchText: "KA",
      pageOffset: 20,
      pageSize: 10,
      sortBy: "endDate",
      sortDirection: "ASC",
    });
  });

  it("sorts a new column newest first, then flips it", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<MyProjectsPage />);

    await user.click(screen.getByRole("button", { name: /Start Date/ }));
    expect(applySearchUpdate()).toMatchObject({ sortBy: "startDate", sortDir: "DESC", pageOffset: 0 });

    mockSearchState = { ...DEFAULT_SEARCH, sortBy: "startDate", sortDir: "DESC" };
    rerender(<MyProjectsPage />);
    await user.click(screen.getByRole("button", { name: /Start Date/ }));
    expect(applySearchUpdate()).toMatchObject({ sortBy: "startDate", sortDir: "ASC" });
  });

  it("clears the search and the sort together", async () => {
    const user = userEvent.setup();
    mockSearchState = { ...DEFAULT_SEARCH, search: "KA", sortBy: "endDate", pageOffset: 10 };
    render(<MyProjectsPage />);

    await user.click(screen.getByRole("button", { name: "Clear Search" }));

    expect(applySearchUpdate()).toMatchObject({ search: undefined, sortBy: undefined, sortDir: "DESC", pageOffset: 0 });
  });

  it("keeps Clear Search disabled until there is search text", () => {
    render(<MyProjectsPage />);

    expect(screen.getByRole("button", { name: "Clear Search" })).toBeDisabled();
  });

  it("says so when there are no projects", () => {
    mockProjects({ data: { projects: [], totalCount: 0 } });

    render(<MyProjectsPage />);

    expect(screen.getByText("No projects found")).toBeInTheDocument();
  });

  it("renders nothing without the project manager role", () => {
    useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: "CRM" }] } });

    const { container } = render(<MyProjectsPage />);

    expect(container).toBeEmptyDOMElement();
  });
});
