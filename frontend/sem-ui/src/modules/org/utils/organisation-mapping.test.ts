import { describe, expect, it } from "vitest";
import { toOrganisation, toOrgUser } from "./organisation-mapping";

describe("toOrganisation", () => {
  it("maps the backend record and drops a null sub type", () => {
    expect(
      toOrganisation({ id: "o1", code: "ORG-1", name: "Selco", orgType: "PLATFORM", orgSubType: null, orgStatus: "ACTIVE", orgPocName: "Asha" }),
    ).toEqual(
      expect.objectContaining({ id: "o1", code: "ORG-1", name: "Selco", orgType: "PLATFORM", orgSubType: undefined, status: "ACTIVE", pocName: "Asha" }),
    );
  });
});

describe("toOrgUser", () => {
  it("keeps the link id apart from the user's uuid and skips roles without a code", () => {
    expect(
      toOrgUser({ id: "ou1", userId: "x", user: { uuid: "u1", name: "Ravi", roles: [{ code: "SPOC" }, { name: "No code" }] } }),
    ).toEqual(expect.objectContaining({ orgUserId: "ou1", userId: "u1", name: "Ravi", roleCodes: ["SPOC"] }));
  });

  it("copes with a link whose user is missing", () => {
    expect(toOrgUser({ id: "ou1", userId: "u1" })).toEqual(
      expect.objectContaining({ orgUserId: "ou1", userId: "u1", roleCodes: [] }),
    );
  });
});
