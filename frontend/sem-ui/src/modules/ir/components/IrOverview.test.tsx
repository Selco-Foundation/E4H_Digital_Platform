import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
vi.mock("../hooks/use-installation-plans", () => ({ useInstallationPlans: vi.fn() }));

import { loadModules, useAuthStore } from "@/shared";
import { useInstallationPlans } from "../hooks/use-installation-plans";
import { IR_REVIEWER_ROLE } from "../utils/access";
import { IrKpis } from "./IrOverview";

const initialAuth = useAuthStore.getState();

function mockPlans(state: Record<string, unknown>) {
  vi.mocked(useInstallationPlans).mockReturnValue(state as unknown as ReturnType<typeof useInstallationPlans>);
}

beforeEach(() => {
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: IR_REVIEWER_ROLE }] } });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("IrKpis", () => {
  it("shows the reviewer's plan count and links to the plan list", () => {
    mockPlans({ data: { plans: [], totalCount: 27 }, isLoading: false });

    render(<IrKpis />);

    expect(screen.getByText("Total Installation Plans")).toBeInTheDocument();
    expect(screen.getByText("27")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/sem-ui/employee/ir/installation-plans");
    expect(loadModules).toHaveBeenCalledWith(["rainmaker-qc"]);
  });

  it("shows a dash while loading", () => {
    mockPlans({ data: undefined, isLoading: true });

    render(<IrKpis />);

    expect(screen.getByText("-")).toBeInTheDocument();
  });

  it("renders nothing for a user without the reviewer role", () => {
    mockPlans({ data: undefined, isLoading: false });
    useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: "COMPLAINANT" }] } });

    const { container } = render(<IrKpis />);

    expect(container).toBeEmptyDOMElement();
  });
});
