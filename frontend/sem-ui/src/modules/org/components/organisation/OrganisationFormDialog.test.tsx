import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/shared";
import { toast } from "@/ui";
import { OrganisationFormDialog } from "./OrganisationFormDialog";

const save = vi.hoisted(() => ({ mutate: vi.fn(), isPending: false }));
vi.mock("../../hooks/use-save-organisation", () => ({ useSaveOrganisation: () => save }));
vi.mock("../../hooks/use-org-status-codes", () => ({ useOrgStatusCodes: () => ({ data: ["ACTIVE", "INACTIVE"] }) }));

const initialAuth = useAuthStore.getState();
const organisation = {
  id: "o1",
  name: "Sun Works",
  orgType: "VENDOR" as const,
  status: "SUSPENDED",
  pocName: "Asha",
  pocPhone: "9876543210",
  pocEmail: "asha@example.org",
  pocUsername: "asha",
};

beforeEach(() => {
  save.mutate.mockReset();
  save.isPending = false;
  useAuthStore.setState({ user: { roles: [{ code: "ORG_PLATFORM_ADMIN" }] } });
});

afterEach(() => {
  useAuthStore.setState(initialAuth, true);
});

describe("OrganisationFormDialog", () => {
  it("shows what is missing instead of saving", async () => {
    render(<OrganisationFormDialog open onOpenChange={vi.fn()} orgType="PLATFORM" />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findAllByText("Required")).toHaveLength(5);
    expect(save.mutate).not.toHaveBeenCalled();
  });

  it("saves the edited values, then says so and closes", async () => {
    const onOpenChange = vi.fn();
    const success = vi.spyOn(toast, "success");
    render(<OrganisationFormDialog open onOpenChange={onOpenChange} orgType="VENDOR" organisation={organisation} />);

    const name = screen.getByLabelText(/Organisation Name/);
    await userEvent.clear(name);
    await userEvent.type(name, "Moon Works");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(save.mutate).toHaveBeenCalled());
    const [values, callbacks] = save.mutate.mock.calls[0];
    expect(values).toEqual(expect.objectContaining({ name: "Moon Works", status: "SUSPENDED", pocPassword: "" }));

    callbacks.onSuccess();
    expect(success).toHaveBeenCalledWith("Organisation updated successfully");
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("keeps the form open when the save fails, and says why", async () => {
    const onOpenChange = vi.fn();
    const failure = vi.spyOn(toast, "error");
    render(<OrganisationFormDialog open onOpenChange={onOpenChange} orgType="VENDOR" organisation={organisation} />);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(save.mutate).toHaveBeenCalled());
    save.mutate.mock.calls[0][1].onError({ response: { data: { Errors: [{ message: "Phone in use" }] } } });
    expect(failure).toHaveBeenCalledWith("Failed to update organisation", { description: "Phone in use" });
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it.each([
    ["ORG_PLATFORM_ADMIN", false],
    ["ORG_ADMIN", true],
    ["VENDOR_ADMIN", true],
  ])("status for %s: disabled is %s", (role, disabled) => {
    useAuthStore.setState({ user: { roles: [{ code: role }] } });
    render(<OrganisationFormDialog open onOpenChange={vi.fn()} orgType="VENDOR" organisation={organisation} />);

    const status = screen.getByRole("combobox", { name: /Status/ });
    expect(status).toHaveTextContent("Suspended");
    expect(status.hasAttribute("disabled")).toBe(disabled);
  });

  it("can't be closed while saving", async () => {
    save.isPending = true;
    const onOpenChange = vi.fn();
    render(<OrganisationFormDialog open onOpenChange={onOpenChange} orgType="PLATFORM" />);

    await userEvent.keyboard("{Escape}");
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Saving/ })).toBeDisabled();
  });
});
