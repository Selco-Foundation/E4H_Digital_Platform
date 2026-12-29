import { describe, expect, it } from "vitest";
import { heldRoleGroups, roleGroupsForOrganisation } from "./role-groups";

const spoc = { code: "SPOC", name: "State SPOC", orgType: "PLATFORM", roleCodes: ["SPOC"] };
const crm = { code: "CRM", name: "CRM", orgType: "PLATFORM", orgSubType: "", roleCodes: ["COMPLAINT_ASSESSOR", "COMPLAINANT"] };
const installer = { code: "I", name: "Installer", orgType: "VENDOR", orgSubType: "INSTALLATION_VENDOR", roleCodes: ["I"] };
const amc = { code: "A", name: "AMC", orgType: "VENDOR", orgSubType: "AMC_VENDOR", roleCodes: ["A"] };
const all = [spoc, crm, installer, amc];

describe("roleGroupsForOrganisation", () => {
  it("matches a platform organisation, which has no sub type", () => {
    expect(roleGroupsForOrganisation(all, { orgType: "PLATFORM" })).toEqual([spoc, crm]);
  });

  it("matches a vendor organisation on its sub type too", () => {
    expect(roleGroupsForOrganisation(all, { orgType: "VENDOR", orgSubType: "INSTALLATION_VENDOR" })).toEqual([installer]);
  });

  it("gives none until the organisation is known", () => {
    expect(roleGroupsForOrganisation(all, undefined)).toEqual([]);
  });
});

describe("heldRoleGroups", () => {
  it("counts a group only when the user has every role in it", () => {
    expect(heldRoleGroups(all, ["COMPLAINT_ASSESSOR", "SPOC"])).toEqual([spoc]);
    expect(heldRoleGroups(all, ["COMPLAINT_ASSESSOR", "COMPLAINANT"])).toEqual([crm]);
  });

  it("ignores a group with no roles", () => {
    expect(heldRoleGroups([{ name: "Empty", roleCodes: [] }, { name: "Missing" }], ["SPOC"])).toEqual([]);
  });
});
