import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { ImKpis, ImOverviewActions, ImOverviewBanner } from "./ImOverview";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/shared", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared")>();
  return { ...actual, loadModules: vi.fn().mockResolvedValue(undefined) };
});

vi.mock("../hooks/use-im-inbox-summary", () => ({ useImInboxSummary: vi.fn() }));

import { useImInboxSummary } from "../hooks/use-im-inbox-summary";

const endUser = { roles: [{ code: "COMPLAINANT" }] };
const crmUser = { roles: [{ code: "COMPLAINANT" }, { code: "COMPLAINT_ASSESSOR" }] };
const nonEndUserWithAccess = { roles: [{ code: "COMPLAINT_RESOLVER" }] };
const noAccessUser = { roles: [{ code: "OTHER" }] };

afterEach(() => {
  useAuthStore.setState({ user: null });
});

describe("ImKpis", () => {
  it("renders nothing when the user lacks IM access", () => {
    useAuthStore.setState({ user: noAccessUser });
    vi.mocked(useImInboxSummary).mockReturnValue({ data: undefined, isLoading: false } as never);

    const { container } = render(<ImKpis />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when the user has no roles at all", () => {
    useAuthStore.setState({ user: { roles: [] } });
    vi.mocked(useImInboxSummary).mockReturnValue({ data: undefined, isLoading: false } as never);

    const { container } = render(<ImKpis />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders total, nearing-SLA and resolved stats linked to the inbox when the user has IM access", () => {
    useAuthStore.setState({ user: endUser });
    vi.mocked(useImInboxSummary).mockReturnValue({
      data: { totalCount: 12, nearingSlaCount: 3, resolvedCount: 5 },
      isLoading: false,
    } as never);

    render(<ImKpis />);

    expect(screen.getByText("Total")).toBeInTheDocument();
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("Nearing SLA")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveAttribute("href", "/sem-ui/employee/im/inbox");
    expect(links[1]).toHaveAttribute("href", "/sem-ui/employee/im/inbox?nearing=1");
    expect(screen.getByText("Resolved")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    const filter = new URL(links[2].getAttribute("href")!, "http://x").searchParams.get("filter");
    expect(JSON.parse(filter!)).toEqual({ pgrQuery: { applicationStatus: "RESOLVED,CLOSEDAFTERRESOLUTION" } });
  });

  it("shows a dash placeholder for every stat while loading", () => {
    useAuthStore.setState({ user: endUser });
    vi.mocked(useImInboxSummary).mockReturnValue({ data: undefined, isLoading: true } as never);

    render(<ImKpis />);

    expect(screen.getAllByText("-")).toHaveLength(3);
  });
});

describe("ImOverviewActions", () => {
  it("renders nothing for a facility user, who gets the banner instead", () => {
    useAuthStore.setState({ user: endUser });

    const { container } = render(<ImOverviewActions />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when the user has IM access but cannot create an incident", () => {
    useAuthStore.setState({ user: nonEndUserWithAccess });

    const { container } = render(<ImOverviewActions />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders a raise-ticket link for CRM", () => {
    useAuthStore.setState({ user: crmUser });

    render(<ImOverviewActions />);

    expect(screen.getByRole("link")).toHaveAttribute("href", "/sem-ui/employee/im/incident/create");
    expect(screen.getByText("Raise Ticket")).toBeInTheDocument();
  });
});

describe("ImOverviewBanner", () => {
  it("renders nothing when the user lacks IM access", () => {
    useAuthStore.setState({ user: noAccessUser });

    const { container } = render(<ImOverviewBanner />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing when the user has IM access but cannot create an incident", () => {
    useAuthStore.setState({ user: nonEndUserWithAccess });

    const { container } = render(<ImOverviewBanner />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders nothing for CRM, who get the raise-ticket action instead", () => {
    useAuthStore.setState({ user: crmUser });

    const { container } = render(<ImOverviewBanner />);

    expect(container).toBeEmptyDOMElement();
  });

  it("renders a raise-ticket link for a facility user", () => {
    useAuthStore.setState({ user: endUser });

    render(<ImOverviewBanner />);

    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/sem-ui/employee/im/incident/create",
    );
    expect(screen.getByText("Raise Ticket")).toBeInTheDocument();
  });
});
