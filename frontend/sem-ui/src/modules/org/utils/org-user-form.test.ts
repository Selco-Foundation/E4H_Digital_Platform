import { describe, expect, it, vi } from "vitest";
import { createOrgUserSchema, orgUserSavedMessage, toOrgUserFormValues, toOrgUserPayload } from "./org-user-form";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  tenantId: () => "in",
}));

const t = ((key: string) => key) as never;
const groups = [{ code: "CRM", name: "CRM", roleCodes: ["ASSESSOR", "COMPLAINANT"] }];
const user = {
  orgUserId: "ou1",
  userId: "u1",
  name: "Ravi",
  userName: "ravi",
  mobileNumber: "9876543210",
  emailId: "ravi@example.org",
  roleCodes: ["ASSESSOR", "COMPLAINANT", "EMPLOYEE"],
  jurisdictions: [],
};
const values = toOrgUserFormValues(user, groups);

function errorsFor(changes: Partial<typeof values>) {
  const result = createOrgUserSchema(t).safeParse({ ...values, ...changes });
  return result.success ? {} : result.error.flatten().fieldErrors;
}

describe("createOrgUserSchema", () => {
  it("accepts a saved user with the password left blank", () => {
    expect(errorsFor({})).toEqual({});
    expect(errorsFor({ name: "Ravi 2" })).toEqual({});
  });

  it("requires everything but the password", () => {
    expect(Object.keys(errorsFor(toOrgUserFormValues(undefined, groups)))).toEqual([
      "name",
      "userName",
      "mobileNumber",
      "emailId",
      "roleGroups",
    ]);
  });

  it.each([
    ["mobileNumber", "98765"],
    ["emailId", "ravi@"],
    ["emailId", `${"r".repeat(60)}@example.org`],
    ["password", "short"],
  ] as const)("refuses a bad %s", (field, value) => {
    expect(Object.keys(errorsFor({ [field]: value }))).toEqual([field]);
  });

  it("wants the password typed twice", () => {
    expect(errorsFor({ password: "secret@1", confirmPassword: "secret@2" })).toHaveProperty("confirmPassword");
    expect(errorsFor({ password: "secret@1", confirmPassword: "secret@1" })).toEqual({});
  });
});

describe("toOrgUserPayload", () => {
  it("sends only the edited fields, every role of the picked groups, and no blank password", () => {
    expect(toOrgUserPayload(values, [], groups, [{ code: "ASSESSOR", name: "Assessor" }])).toEqual({
      name: "Ravi",
      userName: "ravi",
      mobileNumber: "9876543210",
      emailId: "ravi@example.org",
      tenantId: "in",
      roles: [
        { code: "ASSESSOR", name: "Assessor", tenantId: "in" },
        { code: "COMPLAINANT", tenantId: "in" },
      ],
      jurisdiction: [],
    });
  });

  it("sends a typed password", () => {
    expect(toOrgUserPayload({ ...values, password: "secret@1" }, [], groups, [])).toHaveProperty("password", "secret@1");
  });
});

describe("orgUserSavedMessage", () => {
  it.each([
    [true, true, true, "User created. Their login details have been emailed to them.", false],
    [true, false, undefined, "User created successfully", false],
    [false, false, undefined, "User updated successfully", false],
    [false, true, true, "User updated. They have been emailed their new login details.", false],
    [false, true, undefined, "User updated and password reset.", false],
  ])("create %s, password %s, emailed %s: %s", (isCreate, passwordSent, credentialsEmailSent, message, emailFailed) => {
    expect(orgUserSavedMessage(t, { isCreate, passwordSent, response: { credentialsEmailSent } })).toEqual({
      message,
      emailFailed,
    });
  });

  it.each([true, false])("says when the email failed (create: %s)", (isCreate) => {
    const saved = orgUserSavedMessage(t, { isCreate, passwordSent: true, response: { credentialsEmailSent: false } });
    expect(saved.emailFailed).toBe(true);
    expect(saved.message).toMatch(/could not be sent/);
  });
});
