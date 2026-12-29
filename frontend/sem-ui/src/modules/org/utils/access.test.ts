import { describe, expect, it } from "vitest";
import {
  assignableRoleGroups,
  canManageOrgUser,
  canResetOrgUserPassword,
  hasOrgAccess,
  isOrgPlatformAdmin,
  isSingleOrgAdmin,
  showsOrgLists,
} from "./access";

describe("org access", () => {
  it.each([
    ["ORG_PLATFORM_ADMIN", true, false, true],
    ["ORG_ADMIN", false, true, true],
    ["VENDOR_ADMIN", false, true, true],
    // Retired, but MDMS gives it the same name as VENDOR_ADMIN.
    ["AMC_VENDOR_ADMIN", false, false, false],
    ["COMPLAINANT", false, false, false],
  ])("%s: platform admin %s, single-organisation admin %s, any access %s", (code, platform, single, any) => {
    const roles = [{ code }];
    expect(isOrgPlatformAdmin(roles)).toBe(platform);
    expect(isSingleOrgAdmin(roles)).toBe(single);
    expect(hasOrgAccess(roles)).toBe(any);
  });

  it.each([
    // The wider role lifts ORG_ADMIN's limit, but a vendor's admin always works in their own organisation.
    [["ORG_PLATFORM_ADMIN"], false, true],
    [["ORG_ADMIN", "ORG_PLATFORM_ADMIN"], false, true],
    [["VENDOR_ADMIN", "ORG_PLATFORM_ADMIN"], true, false],
    [["VENDOR_ADMIN"], true, false],
    [["ORG_ADMIN"], true, false],
  ])("%j: own organisation %s, organisation lists %s", (codes, single, lists) => {
    const roles = codes.map((code) => ({ code }));
    expect(isSingleOrgAdmin(roles)).toBe(single);
    expect(showsOrgLists(roles)).toBe(lists);
  });

  it("refuses a user with no roles", () => {
    expect(hasOrgAccess(undefined)).toBe(false);
  });
});

const as = (...codes: string[]) => codes.map((code) => ({ code }));

describe("canManageOrgUser", () => {
  it.each([
    [["ORG_ADMIN"], false],
    [["ORG_ADMIN", "ORG_PLATFORM_ADMIN"], true],
    [["VENDOR_ADMIN"], true],
    [["ORG_PLATFORM_ADMIN"], true],
  ])("%j on a platform admin: %s", (caller, allowed) => {
    expect(canManageOrgUser(as(...caller), { roleCodes: ["ORG_PLATFORM_ADMIN"] })).toBe(allowed);
  });

  it("lets an ORG_ADMIN manage anyone else", () => {
    expect(canManageOrgUser(as("ORG_ADMIN"), { roleCodes: ["ORG_ADMIN"] })).toBe(true);
  });
});

describe("canResetOrgUserPassword", () => {
  const platformAdmin = { userId: "u2", roleCodes: ["ORG_PLATFORM_ADMIN"] };
  const installer = { userId: "u3", roleCodes: ["INSTALLER"] };

  it.each([
    ["ORG_PLATFORM_ADMIN", platformAdmin, true],
    ["ORG_ADMIN", platformAdmin, false],
    ["VENDOR_ADMIN", platformAdmin, false],
    ["ORG_ADMIN", installer, true],
    ["VENDOR_ADMIN", installer, true],
    ["COMPLAINANT", installer, false],
  ])("%s on %j: %s", (caller, target, allowed) => {
    expect(canResetOrgUserPassword({ uuid: "u1", roles: as(caller) }, target)).toBe(allowed);
  });

  it("refuses the caller's own password and a user without a uuid", () => {
    const caller = { uuid: "u1", roles: as("ORG_PLATFORM_ADMIN") };
    expect(canResetOrgUserPassword(caller, { userId: "u1", roleCodes: [] })).toBe(false);
    expect(canResetOrgUserPassword(caller, { userId: "", roleCodes: [] })).toBe(false);
  });
});

describe("assignableRoleGroups", () => {
  const spoc = { name: "State SPOC", roleCodes: ["SPOC"] };
  const platform = { name: "Platform Admin", roleCodes: ["ORG_PLATFORM_ADMIN"] };

  it("never offers the platform admin role for a new user", () => {
    expect(assignableRoleGroups([spoc, platform], as("ORG_PLATFORM_ADMIN"))).toEqual([spoc]);
  });

  it("keeps it for a user who already holds it, so saving doesn't take it away", () => {
    expect(assignableRoleGroups([spoc, platform], as("ORG_PLATFORM_ADMIN"), ["ORG_PLATFORM_ADMIN"])).toEqual([spoc, platform]);
    expect(assignableRoleGroups([spoc, platform], as("ORG_ADMIN"), ["ORG_PLATFORM_ADMIN"])).toEqual([spoc]);
  });
});
