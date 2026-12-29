import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { toast } from "@/ui";
import { OrgUserFormDialog } from "./OrgUserFormDialog";

const mocks = vi.hoisted(() => ({
  save: { mutate: vi.fn(), isPending: false },
  hierarchy: { data: undefined as unknown, isError: false },
}));
vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  tenantId: () => "in",
  useBoundaryHierarchy: () => mocks.hierarchy,
}));
vi.mock("../../hooks/use-org-user-mutations", () => ({ useSaveOrgUser: () => mocks.save }));
vi.mock("../../hooks/use-org-roles", () => ({
  useOrgRoles: () => ({
    data: [
      { code: "VENDOR", name: "Vendor", allowedJurisdictionLevels: ["Facility"] },
      { code: "STAFF", name: "Field Staff", jurisdictionScoped: false },
    ],
  }),
}));
vi.mock("../../hooks/use-org-role-groups", () => ({
  useOrgRoleGroups: () => ({
    data: [
      { code: "VENDOR", name: "Vendor", orgType: "VENDOR", roleCodes: ["VENDOR"] },
      { code: "STAFF", name: "Field Staff", orgType: "VENDOR", roleCodes: ["STAFF"] },
      { code: "SPOC", name: "State SPOC", orgType: "PLATFORM", roleCodes: ["SPOC"] },
    ],
  }),
}));

const initialAuth = useAuthStore.getState();
const organisation = { id: "o1", name: "Sun Works", orgType: "VENDOR" as const };
const facility = (id: string, code: string) => ({
  id,
  boundary: code,
  boundaryType: "Facility",
  hierarchy: "SELCO",
  tenantId: "in",
  isActive: true,
  roles: [],
});
const ravi = {
  orgUserId: "ou1",
  userId: "u2",
  name: "Ravi",
  userName: "ravi",
  mobileNumber: "9876543210",
  emailId: "ravi@example.org",
  roleCodes: ["VENDOR", "EMPLOYEE"],
  jurisdictions: [facility("j1", "F1"), facility("j2", "F2")],
};

const pick = async (field: RegExp, option: string) => {
  await userEvent.click(screen.getByRole("button", { name: field }));
  await userEvent.click(screen.getByRole("button", { name: option }));
};
// Phones get cards with the same buttons, so the table's are picked by name.
const inTable = () => within(screen.getByRole("table"));
const submit = () => userEvent.click(screen.getByRole("button", { name: "Save" }));
const savedUser = () => mocks.save.mutate.mock.calls[0][0].user;

beforeEach(() => {
  mocks.save.mutate.mockReset();
  mocks.save.isPending = false;
  mocks.hierarchy = {
    isError: false,
    data: {
      countries: [{ code: "India", parentCode: "" }],
      states: [{ code: "KA", parentCode: "India" }],
      districts: [{ code: "BLR", parentCode: "KA" }],
      blocks: [{ code: "B1", parentCode: "BLR" }],
      facilities: [
        { code: "F1", parentCode: "B1" },
        { code: "F2", parentCode: "B1" },
        { code: "F3", parentCode: "B1" },
      ],
    },
  };
  useAuthStore.setState({ user: { uuid: "u1", roles: [{ code: "VENDOR_ADMIN" }] } });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("OrgUserFormDialog: adding", () => {
  it("shows what is missing instead of saving", async () => {
    render(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} />);
    await submit();

    expect(await screen.findAllByText("Required")).toHaveLength(4);
    expect(screen.getByText("Select at least one role")).toBeInTheDocument();
    expect(mocks.save.mutate).not.toHaveBeenCalled();
  });

  it("asks for an assignment, refuses a level the role isn't allowed at, then saves", async () => {
    render(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} />);
    await userEvent.type(screen.getByLabelText(/^Name/), "Asha");
    await userEvent.type(screen.getByLabelText(/^Username/), "asha");
    await userEvent.type(screen.getByLabelText(/^Contact/), "9876543210");
    await userEvent.type(screen.getByLabelText(/^Email/), "asha@example.org");
    await userEvent.click(screen.getByRole("button", { name: /^Roles/ }));
    expect(screen.queryByRole("button", { name: "State SPOC" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Vendor" }));
    await userEvent.click(screen.getByRole("button", { name: /^Roles/ }));

    await submit();
    expect(await screen.findByText("Add at least one assignment for this user")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Add Assignment" }));
    expect(screen.getByRole("button", { name: /^State/ })).toBeDisabled();
    await pick(/^Country/, "India");
    await pick(/^State/, "KA");
    await submit();
    expect(await screen.findByText(/Vendor can't be assigned at State level/)).toBeInTheDocument();

    await pick(/^District/, "BLR");
    await pick(/^Block/, "B1");
    await pick(/^Facility/, "F3");
    await submit();

    await waitFor(() => expect(mocks.save.mutate).toHaveBeenCalled());
    expect(mocks.save.mutate.mock.calls[0][0].orgUserId).toBeUndefined();
    expect(savedUser()).toEqual(
      expect.objectContaining({
        name: "Asha",
        roles: [{ code: "VENDOR", name: "Vendor", tenantId: "in" }],
        jurisdiction: [expect.objectContaining({ boundary: "F3", boundaryType: "Facility", isActive: true, roles: [] })],
      }),
    );
    expect(savedUser()).not.toHaveProperty("password");
  });
});

describe("OrgUserFormDialog: editing", () => {
  it("sends every saved assignment back: kept, moved with its id, and removed as inactive", async () => {
    render(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} user={ravi} />);

    await userEvent.click(inTable().getByRole("button", { name: "Edit Assignment F1" }));
    await pick(/^Facility/, "F3");
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(inTable().getByRole("button", { name: "Edit Assignment F3" })).toBeInTheDocument();

    await userEvent.click(inTable().getByRole("button", { name: "Remove assignment F2" }));
    expect(inTable().getByRole("button", { name: "Restore assignment F2" })).toBeInTheDocument();
    await submit();

    await waitFor(() => expect(mocks.save.mutate).toHaveBeenCalled());
    expect(mocks.save.mutate.mock.calls[0][0].orgUserId).toBe("ou1");
    expect(savedUser().jurisdiction).toEqual([
      { ...facility("j1", "F3") },
      { ...facility("j2", "F2"), isActive: false },
    ]);
  });

  it("takes an unticked role off the assignments for good", async () => {
    const both = { ...ravi, roleCodes: ["VENDOR", "STAFF"] };
    both.jurisdictions = [{ ...facility("j1", "F1"), roles: [{ code: "VENDOR" }] as never[] }, facility("j2", "F2")];
    render(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} user={both} />);
    const row = () => inTable().getByRole("button", { name: "Edit Assignment F1" }).closest("tr");
    expect(row()).toHaveTextContent("Vendor");

    await userEvent.click(screen.getByRole("button", { name: /^Roles/ }));
    const vendor = () => screen.getByRole("button", { name: "Vendor" });
    await userEvent.click(vendor());
    expect(row()).toHaveTextContent("All roles");
    await userEvent.click(vendor());
    expect(row()).toHaveTextContent("All roles");
  });

  it("keeps a role that doesn't depend on a place on the assignment that names it", async () => {
    const both = { ...ravi, roleCodes: ["VENDOR", "STAFF"] };
    both.jurisdictions = [{ ...facility("j1", "F1"), roles: [{ code: "STAFF" }] as never[] }, facility("j2", "F2")];
    render(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} user={both} />);
    await userEvent.click(inTable().getByRole("button", { name: "Edit Assignment F1" }));
    expect(screen.queryByText("All roles", { selector: "p *" })).not.toBeInTheDocument();

    await pick(/^Applies to/, "Vendor");
    await submit();
    await waitFor(() => expect(mocks.save.mutate).toHaveBeenCalled());
    expect(savedUser().jurisdiction[0].roles.map((role: { code: string }) => role.code)).toEqual(["VENDOR", "STAFF"]);
  });

  it("searches the saved assignments", async () => {
    render(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} user={ravi} />);
    await userEvent.type(screen.getByRole("searchbox", { name: "Search assignments" }), "f2");

    expect(inTable().getByRole("button", { name: "Edit Assignment F2" })).toBeInTheDocument();
    expect(inTable().queryByRole("button", { name: "Edit Assignment F1" })).not.toBeInTheDocument();
  });

  it("explains roles that don't depend on a place", async () => {
    render(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} user={{ ...ravi, roleCodes: ["STAFF"] }} />);
    expect(screen.getByText(/Assignments don't affect what these roles can see: Field Staff\./)).toHaveTextContent(
      "it is set automatically",
    );
  });

  it("hides the password boxes for the admin's own account", () => {
    render(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} user={{ ...ravi, userId: "u1" }} />);
    expect(screen.queryByText("Confirm Password")).not.toBeInTheDocument();
  });

  it("keeps the form open when the save fails, and drops the password boxes when the password was refused", async () => {
    const onClose = vi.fn();
    const failure = vi.spyOn(toast, "error");
    render(<OrgUserFormDialog open onClose={onClose} organisation={organisation} user={ravi} />);
    const passwords = document.querySelectorAll('input[type="password"]');
    await userEvent.type(passwords[0], "secret@1");
    await userEvent.type(passwords[1], "secret@1");
    await submit();
    await waitFor(() => expect(mocks.save.mutate).toHaveBeenCalled());
    expect(savedUser().password).toBe("secret@1");

    mocks.save.mutate.mock.calls[0][1].onError({
      response: { data: { Errors: [{ code: "PASSWORD_SET_OUT_OF_SCOPE" }] } },
    });
    expect(failure).toHaveBeenCalledWith("Failed to update user", {
      description: "You are not allowed to set a password for this user.",
    });
    expect(onClose).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText("Confirm Password")).not.toBeInTheDocument());

    mocks.save.mutate.mockClear();
    await submit();
    await waitFor(() => expect(mocks.save.mutate).toHaveBeenCalled());
    expect(savedUser()).not.toHaveProperty("password");
  });

  it("warns when the login email failed, and closes", async () => {
    const onClose = vi.fn();
    const warning = vi.spyOn(toast, "warning");
    render(<OrgUserFormDialog open onClose={onClose} organisation={organisation} user={ravi} />);
    const passwords = document.querySelectorAll('input[type="password"]');
    await userEvent.type(passwords[0], "secret@1");
    await userEvent.type(passwords[1], "secret@1");
    await submit();
    await waitFor(() => expect(mocks.save.mutate).toHaveBeenCalled());

    mocks.save.mutate.mock.calls[0][1].onSuccess({ credentialsEmailSent: false });
    expect(warning).toHaveBeenCalledWith(expect.stringMatching(/could not be sent/), { duration: 10_000 });
    expect(onClose).toHaveBeenCalled();
  });
});

describe("OrgUserFormDialog: loading and closing", () => {
  it("waits for the places, but still saves the assignments as they are when those can't be loaded", async () => {
    mocks.hierarchy = { data: undefined, isError: false };
    const { rerender } = render(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} user={ravi} />);
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();

    mocks.hierarchy = { data: undefined, isError: true };
    rerender(<OrgUserFormDialog open onClose={vi.fn()} organisation={organisation} user={ravi} />);
    await submit();
    await waitFor(() => expect(mocks.save.mutate).toHaveBeenCalled());
    expect(savedUser().jurisdiction).toEqual(ravi.jurisdictions);
  });

  it("closes on Escape, but not while saving", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<OrgUserFormDialog open onClose={onClose} organisation={organisation} />);
    mocks.save.isPending = true;
    rerender(<OrgUserFormDialog open onClose={onClose} organisation={organisation} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).not.toHaveBeenCalled();

    mocks.save.isPending = false;
    rerender(<OrgUserFormDialog open onClose={onClose} organisation={organisation} />);
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});
