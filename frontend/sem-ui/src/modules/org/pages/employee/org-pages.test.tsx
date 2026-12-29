import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useSyncExternalStore } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The route's search params: `navigate({ search })` updates them and re-renders the page, as the router does.
const route = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  listeners: new Set<() => void>(),
}));
const setRouteSearch = (next: Record<string, unknown>) => {
  route.search = next;
  route.listeners.forEach((listener) => listener());
};

vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  Link: ({ to, children, className }: { to: string; children: React.ReactNode; className?: string }) => (
    <a href={to} className={className}>
      {children}
    </a>
  ),
  useNavigate: () => (opts: { search?: (prev: Record<string, unknown>) => Record<string, unknown> }) => {
    if (opts.search) setRouteSearch(opts.search(route.search));
    return Promise.resolve();
  },
  useSearch: () =>
    useSyncExternalStore(
      (listener) => {
        route.listeners.add(listener);
        return () => route.listeners.delete(listener);
      },
      () => route.search,
    ),
  useParams: () => ({ organisationId: "o1" }),
}));
vi.mock("@/ui", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/ui")>()),
  TopBar: ({
    title,
    breadcrumbs,
    actions,
  }: {
    title: string;
    breadcrumbs: Array<{ label: string; to?: string }>;
    actions?: React.ReactNode;
  }) => (
    <header>
      <h1>{title}</h1>
      <nav>{breadcrumbs.map((crumb) => crumb.label).join(" > ")}</nav>
      {actions}
    </header>
  ),
}));
vi.mock("../../hooks/use-organisations", () => ({
  useOrganisations: vi.fn(),
  useOrganisationDetails: vi.fn(),
  useOwnOrganisationId: vi.fn(),
}));
vi.mock("../../hooks/use-org-users", () => ({ useOrgUsers: vi.fn() }));
vi.mock("../../hooks/use-org-role-groups", () => ({ useOrgRoleGroups: vi.fn() }));
vi.mock("../../hooks/use-org-status-codes", () => ({
  useOrgStatusCodes: () => ({ data: ["ACTIVE", "INACTIVE", "SUSPENDED"] }),
}));
vi.mock("../../hooks/use-save-organisation", () => ({
  useSaveOrganisation: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock("../../hooks/use-org-user-mutations", () => ({
  useSaveOrgUser: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteOrgUser: vi.fn(),
}));
vi.mock("../../hooks/use-org-roles", () => ({ useOrgRoles: () => ({ data: [] }) }));
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  useBoundaryHierarchy: () => ({ data: {} }),
}));

import { useAuthStore } from "@/shared";
import { useOrgRoleGroups } from "../../hooks/use-org-role-groups";
import { useDeleteOrgUser } from "../../hooks/use-org-user-mutations";
import { useOrgUsers } from "../../hooks/use-org-users";
import { useOrganisationDetails, useOrganisations, useOwnOrganisationId } from "../../hooks/use-organisations";
import { MyOrganisationPage } from "./MyOrganisationPage";
import { OrganisationDetailPage } from "./OrganisationDetailPage";
import { VendorOrganisationListPage } from "./OrganisationListPage";

/** The desktop table: phones get cards with the same details, which are in the page too. */
const inTable = () => within(screen.getByRole("table"));

/** Stubs a query hook with the given state. */
function stub(hook: unknown, state: Record<string, unknown>) {
  vi.mocked(hook as () => unknown).mockReturnValue({ isLoading: false, isError: false, ...state });
}

const vendor = {
  id: "o1",
  code: "ORG-1",
  name: "Sun Works",
  orgType: "VENDOR",
  orgSubType: "INSTALLATION_VENDOR",
  status: "SUSPENDED",
  pocName: "Asha",
};

const deleteUser = vi.fn();
const initialAuth = useAuthStore.getState();

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

beforeEach(() => {
  deleteUser.mockReset();
  stub(useDeleteOrgUser, { mutate: deleteUser, isPending: false });
  route.search = { pageOffset: 0, pageSize: 10 };
  stub(useOrganisations, { data: { organisations: [vendor], totalCount: 25 } });
  stub(useOrganisationDetails, { data: vendor });
  stub(useOwnOrganisationId, { data: "o1" });
  stub(useOrgUsers, {
    data: { users: [{ orgUserId: "ou1", userId: "u1", name: "Ravi", roleCodes: ["INSTALLER"], jurisdictions: [] }], totalCount: 1 },
  });
  stub(useOrgRoleGroups, {
    data: [{ code: "I", name: "Field Staff", orgType: "VENDOR", orgSubType: "INSTALLATION_VENDOR", roleCodes: ["INSTALLER"] }],
  });
});

describe("VendorOrganisationListPage", () => {
  it("lists vendor organisations, each linking to its page", () => {
    render(<VendorOrganisationListPage />);

    expect(screen.getByRole("heading", { name: "Vendor Organisations" })).toBeInTheDocument();
    expect(inTable().getByRole("link", { name: "Sun Works" })).toHaveAttribute("href", "/sem-ui/employee/org/organisations/o1");
    expect(inTable().getByText("Suspended")).toBeInTheDocument();
    expect(within(screen.getByRole("list")).getByRole("link")).toHaveAttribute("href", "/sem-ui/employee/org/organisations/o1");
  });

  it("goes back to page one when the search changes", async () => {
    render(<VendorOrganisationListPage />);

    await userEvent.click(screen.getByRole("button", { name: "2" }));
    expect(useOrganisations).toHaveBeenLastCalledWith(expect.objectContaining({ pageOffset: 10 }));

    await userEvent.type(screen.getByRole("searchbox"), "sun");
    await waitFor(() =>
      expect(useOrganisations).toHaveBeenLastCalledWith(
        expect.objectContaining({ orgType: "VENDOR", searchText: "sun", pageOffset: 0, pageSize: 10 }),
      ),
    );
  });

  it("filters by status from page one, keeps the filters in the URL, and clears them together", async () => {
    route.search = { search: "sun", pageOffset: 20, pageSize: 10 };
    render(<VendorOrganisationListPage />);
    expect(screen.getByRole("searchbox")).toHaveValue("sun");

    await userEvent.click(screen.getByRole("button", { name: /^Status/ }));
    await userEvent.click(screen.getByRole("radio", { name: "Inactive" }));
    expect(route.search).toEqual({ search: "sun", status: "INACTIVE", pageOffset: 0, pageSize: 10 });
    expect(useOrganisations).toHaveBeenLastCalledWith(expect.objectContaining({ status: "INACTIVE", searchText: "sun" }));

    await userEvent.click(screen.getByRole("button", { name: "clear all filters" }));
    expect(route.search).toEqual({ pageOffset: 0, pageSize: 10 });
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(screen.getByRole("button", { name: "clear all filters" })).toBeDisabled();
  });

  it("opens the add form, without a status", async () => {
    render(<VendorOrganisationListPage />);
    await userEvent.click(screen.getByRole("button", { name: "Add Vendor Organisation" }));

    const dialog = screen.getByRole("dialog", { name: "Add Vendor Organisation" });
    expect(within(dialog).getByLabelText(/Organisation Name/)).toHaveValue("");
    expect(within(dialog).queryByText("Status")).not.toBeInTheDocument();
  });

  it("says when there are none, and when loading them failed", () => {
    stub(useOrganisations, { data: { organisations: [], totalCount: 0 } });
    const { rerender } = render(<VendorOrganisationListPage />);
    expect(screen.getByText("No organisations found")).toBeInTheDocument();

    expect(screen.queryByRole("button", { name: "1" })).not.toBeInTheDocument();

    stub(useOrganisations, { isError: true });
    rerender(<VendorOrganisationListPage />);
    expect(screen.getByText("Unable to load organisations")).toBeInTheDocument();
  });
});

describe("VendorOrganisationListPage search with no match", () => {
  it("says nothing matches the search", async () => {
    stub(useOrganisations, { data: { organisations: [], totalCount: 0 } });
    render(<VendorOrganisationListPage />);
    await userEvent.type(screen.getByRole("searchbox"), "zzz");
    expect(await screen.findByText("No organisations match your search")).toBeInTheDocument();
  });
});

describe("OrganisationDetailPage", () => {
  it("shows the organisation, its users with their role groups, and a way back to the list", () => {
    render(<OrganisationDetailPage />);

    expect(screen.getByRole("navigation")).toHaveTextContent("Home > Vendor Organisations > Sun Works");
    expect(screen.getByText("Asha")).toBeInTheDocument();
    expect(inTable().getByText("Ravi")).toBeInTheDocument();
    expect(inTable().getByText("Field Staff")).toBeInTheDocument();
  });

  it("filters users by name and role group", async () => {
    render(<OrganisationDetailPage />);

    await userEvent.type(screen.getByRole("searchbox"), "rav");
    await waitFor(() => expect(route.search.search).toBe("rav"));
    await userEvent.click(screen.getByRole("button", { name: /^Role/ }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("checkbox", { name: "Field Staff" }));

    expect(route.search).toEqual({ search: "rav", roles: ["I"], pageOffset: 0, pageSize: 10 });
    expect(useOrgUsers).toHaveBeenLastCalledWith("o1", expect.objectContaining({ name: "rav", roleCodes: ["INSTALLER"] }));
  });

  it("says when no user matches, and waits for the role groups before using picked roles", () => {
    route.search = { roles: ["I"], pageOffset: 0, pageSize: 10 };
    stub(useOrgUsers, { data: { users: [], totalCount: 0 } });
    const { rerender } = render(<OrganisationDetailPage />);
    expect(screen.getByText("No users match your search")).toBeInTheDocument();

    stub(useOrgRoleGroups, { data: undefined, isLoading: true });
    rerender(<OrganisationDetailPage />);
    expect(useOrgUsers).toHaveBeenLastCalledWith("o1", expect.objectContaining({ enabled: false }));
  });

  it("opens the edit form with the organisation's details", async () => {
    render(<OrganisationDetailPage />);
    await userEvent.click(screen.getByRole("button", { name: "Edit" }));

    const dialog = screen.getByRole("dialog", { name: "Edit Organisation" });
    expect(within(dialog).getByLabelText(/Organisation Name/)).toHaveValue("Sun Works");
    expect(within(dialog).getByLabelText(/PoC Name/)).toHaveValue("Asha");
  });

  it("says when the organisation can't be found", () => {
    stub(useOrganisationDetails, { data: null });
    render(<OrganisationDetailPage />);
    expect(screen.getByText("This organisation could not be found")).toBeInTheDocument();
  });
});

describe("MyOrganisationPage", () => {
  it("opens the admin's own organisation without a link to the list", () => {
    render(<MyOrganisationPage />);
    expect(screen.getByRole("navigation")).toHaveTextContent("Home > My Organisation");
  });

  it("says when the admin isn't linked to an organisation", () => {
    stub(useOwnOrganisationId, { data: null });
    render(<MyOrganisationPage />);
    expect(screen.getByText("This organisation could not be found")).toBeInTheDocument();
  });
});

describe("managing an organisation's users", () => {
  it("opens the edit form with the user's details", async () => {
    render(<OrganisationDetailPage />);
    await userEvent.click(inTable().getByRole("button", { name: "Edit User Ravi" }));

    const dialog = screen.getByRole("dialog", { name: "Edit User" });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue("Ravi");
  });

  it("offers Add User only while the organisation is active", async () => {
    const { rerender } = render(<OrganisationDetailPage />);
    const add = screen.getByRole("button", { name: "Add User" });
    expect(add).toBeDisabled();
    expect(add.parentElement).toHaveAttribute(
      "title",
      "Users can't be added while the organisation is inactive or suspended.",
    );

    stub(useOrganisationDetails, { data: { ...vendor, status: undefined } });
    rerender(<OrganisationDetailPage />);
    await userEvent.click(screen.getByRole("button", { name: "Add User" }));
    expect(screen.getByRole("dialog", { name: "Add User" })).toBeInTheDocument();
  });

  it("asks before deleting, and leaves a page its last user was deleted from", async () => {
    route.search = { pageOffset: 10, pageSize: 10 };
    render(<OrganisationDetailPage />);
    await userEvent.click(inTable().getByRole("button", { name: "Delete User Ravi" }));
    expect(deleteUser).not.toHaveBeenCalled();

    const confirm = screen.getByRole("alertdialog", { name: "Delete User" });
    expect(confirm).toHaveTextContent("Ravi");
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
    expect(deleteUser.mock.calls[0][0]).toEqual(expect.objectContaining({ orgUserId: "ou1", userId: "u1" }));

    deleteUser.mock.calls[0][1].onSuccess();
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(route.search.pageOffset).toBe(0);
  });

  it("gives an ORG_ADMIN no actions on a platform admin", () => {
    useAuthStore.setState({ user: { roles: [{ code: "ORG_ADMIN" }] } });
    stub(useOrgUsers, {
      data: {
        users: [{ orgUserId: "ou2", userId: "u2", name: "Meera", roleCodes: ["ORG_PLATFORM_ADMIN"], jurisdictions: [] }],
        totalCount: 1,
      },
    });
    render(<OrganisationDetailPage />);
    expect(inTable().getByText("Meera")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit User Meera" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete User Meera" })).not.toBeInTheDocument();
  });
});
