import { describe, expect, it, vi } from "vitest";
import {
  createOrganisationSchema,
  toNewOrganisation,
  toOrganisationFormValues,
  toUpdatedOrganisation,
  type OrganisationFormValues,
} from "./organisation-form";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  tenantId: () => "in",
}));

const schema = createOrganisationSchema(((key: string) => key) as never);
const valid: OrganisationFormValues = {
  name: "Sun Works",
  status: "ACTIVE",
  pocName: "Asha",
  pocPhone: "9876543210",
  pocEmail: "asha@example.org",
  pocUsername: "asha",
  pocPassword: "",
  pocConfirmPassword: "",
};

/** The message shown under each wrong field. */
function errorsOf(changes: Partial<OrganisationFormValues>) {
  const result = schema.safeParse({ ...valid, ...changes });
  return result.success ? {} : Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message]));
}

describe("createOrganisationSchema", () => {
  it("accepts a form with no password", () => {
    expect(errorsOf({})).toEqual({});
  });

  it("sets no limit on the name's length", () => {
    expect(errorsOf({ name: "S" })).toEqual({});
    expect(errorsOf({ name: "S".repeat(200) })).toEqual({});
  });

  it("requires every field but the password, treating spaces as blank", () => {
    const blank = { name: " ", status: "", pocName: "", pocPhone: "", pocEmail: "", pocUsername: " " };
    expect(errorsOf(blank)).toEqual({
      name: "Required",
      status: "Required",
      pocName: "Required",
      pocPhone: "Required",
      pocEmail: "Required",
      pocUsername: "Required",
    });
  });

  it("checks the phone and email formats", () => {
    expect(errorsOf({ pocPhone: "12345", pocEmail: "asha@" })).toEqual({
      pocPhone: "Enter a valid 10-digit phone number",
      pocEmail: "Enter a valid email address",
    });
  });

  it("reports a password problem on the box it belongs to, even while other fields are wrong", () => {
    expect(errorsOf({ pocName: "", pocPassword: "short" })).toEqual({
      pocName: "Required",
      pocPassword: "The password does not meet the password rules",
    });
    expect(errorsOf({ pocPassword: "sunny@123" })).toEqual({ pocConfirmPassword: "Re-enter the password to confirm it" });
    expect(errorsOf({ pocPassword: "sunny@123", pocConfirmPassword: "sunny@124" })).toEqual({
      pocConfirmPassword: "Password and confirm password do not match",
    });
    expect(errorsOf({ pocConfirmPassword: "sunny@123" })).toEqual({
      pocPassword: "Enter the password, or clear Confirm Password",
    });
    expect(errorsOf({ pocPassword: "sunny@123", pocConfirmPassword: "sunny@123" })).toEqual({});
  });
});

describe("toOrganisationFormValues", () => {
  it("starts a new organisation as Active", () => {
    expect(toOrganisationFormValues().status).toBe("ACTIVE");
  });
});

describe("toNewOrganisation", () => {
  it("gives a vendor its sub type, and a platform organisation none", () => {
    expect(toNewOrganisation("VENDOR", valid)).toEqual({
      tenantId: "in",
      name: "Sun Works",
      orgType: "VENDOR",
      orgSubType: "INSTALLATION_VENDOR",
      orgStatus: "ACTIVE",
      orgPocName: "Asha",
      orgPocPhone: "9876543210",
      orgPocEmail: "asha@example.org",
      orgPocUsername: "asha",
      isActive: true,
      orgAddress: [],
    });
    expect(toNewOrganisation("PLATFORM", valid)).not.toHaveProperty("orgSubType");
  });

  it("sends a password only when one was typed", () => {
    expect(toNewOrganisation("VENDOR", valid)).not.toHaveProperty("orgPocPassword");
    expect(toNewOrganisation("VENDOR", { ...valid, pocPassword: "sunny@123" }).orgPocPassword).toBe("sunny@123");
  });
});

describe("toUpdatedOrganisation", () => {
  const stored = { id: "o1", code: "ORG-1", applicationNumber: "APP-1", name: "Old", orgType: "VENDOR", orgStatus: "SUSPENDED" };

  it("keeps the stored fields the form doesn't show", () => {
    expect(toUpdatedOrganisation(stored, valid, true)).toEqual(
      expect.objectContaining({ id: "o1", code: "ORG-1", applicationNumber: "APP-1", name: "Sun Works", orgStatus: "ACTIVE" }),
    );
  });

  it("keeps the stored status unless the user may change it", () => {
    expect(toUpdatedOrganisation(stored, valid, false).orgStatus).toBe("SUSPENDED");
  });
});
