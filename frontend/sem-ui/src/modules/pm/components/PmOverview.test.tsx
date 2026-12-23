import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  loadModules: vi.fn(() => Promise.resolve()),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("../hooks/use-projects", () => ({ useProjects: vi.fn() }));

import { loadModules, PROJECT_MANAGER_ROLE, useAuthStore } from "@/shared";
import { useProjects } from "../hooks/use-projects";
import { PmKpis, PmOverviewActions } from "./PmOverview";

const initialAuth = useAuthStore.getState();

function mockProjects(state: Record<string, unknown>) {
  vi.mocked(useProjects).mockReturnValue({
    data: undefined,
    isLoading: false,
    ...state,
  } as unknown as ReturnType<typeof useProjects>);
}

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
  vi.mocked(loadModules).mockClear();
});

describe("PmKpis", () => {
  it("shows the project total, opening My Projects", () => {
    useAuthStore.setState({ user: { roles: [{ code: PROJECT_MANAGER_ROLE }] } });
    mockProjects({ data: { projects: [], totalCount: 126 } });

    render(<PmKpis />);

    const tile = screen.getByRole("link", { name: /Total Projects/ });
    expect(tile).toHaveAttribute("href", expect.stringMatching(/\/employee\/pm\/projects$/));
    expect(tile).toHaveTextContent("126");
    expect(useProjects).toHaveBeenCalledWith({ pageSize: 1 });
    expect(loadModules).toHaveBeenCalledWith(["rainmaker-pm"]);
  });

  it("shows a dash while the total loads", () => {
    useAuthStore.setState({ user: { roles: [{ code: PROJECT_MANAGER_ROLE }] } });
    mockProjects({ isLoading: true });

    render(<PmKpis />);

    expect(screen.getByRole("link", { name: /Total Projects/ })).toHaveTextContent("-");
  });

  it("renders nothing for anyone else", () => {
    useAuthStore.setState({ user: { roles: [{ code: "CRM" }] } });
    mockProjects({});

    const { container } = render(<PmKpis />);

    expect(container).toBeEmptyDOMElement();
    expect(loadModules).not.toHaveBeenCalled();
  });
});

describe("PmOverviewActions", () => {
  it("offers the project manager New Project", () => {
    useAuthStore.setState({ user: { roles: [{ code: PROJECT_MANAGER_ROLE }] } });

    render(<PmOverviewActions />);

    expect(screen.getByRole("link", { name: "New Project" })).toHaveAttribute(
      "href",
      expect.stringMatching(/\/employee\/pm\/project\/create$/),
    );
  });

  it("renders nothing for anyone else", () => {
    useAuthStore.setState({ user: { roles: [{ code: "CRM" }] } });

    const { container } = render(<PmOverviewActions />);

    expect(container).toBeEmptyDOMElement();
  });
});
