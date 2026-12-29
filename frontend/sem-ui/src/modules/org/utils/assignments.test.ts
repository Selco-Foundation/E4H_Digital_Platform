import { describe, expect, it, vi } from "vitest";
import type { OrgJurisdictionRecord } from "../types/organisation";
import { boundaryPath, pruneAssignmentGroups, toAssignments, toJurisdictions, type Assignment } from "./assignments";

vi.mock("@/shared", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared")>()),
  tenantId: () => "in",
}));

const t = ((key: string) => key) as never;

const hierarchy = {
  countries: [{ code: "India", parentCode: "" }],
  states: [{ code: "KA", parentCode: "India" }],
  districts: [{ code: "BLR", parentCode: "KA" }],
  blocks: [{ code: "B1", parentCode: "BLR" }],
  facilities: [{ code: "F1", parentCode: "B1" }],
};
const orgRoles = [
  { code: "SPOC", name: "State SPOC", allowedJurisdictionLevels: ["Country", "State"] },
  { code: "ASSESSOR", name: "Assessor" },
  { code: "VENDOR", name: "Vendor", allowedJurisdictionLevels: ["Facility"] },
  { code: "REVIEWER", name: "Reviewer", jurisdictionScoped: false },
];
const groups = [
  { code: "SPOC", name: "State SPOC", roleCodes: ["SPOC"] },
  // COMPLAINANT has no OrgRoles entry, but is still granted.
  { code: "CRM", name: "CRM", roleCodes: ["ASSESSOR", "COMPLAINANT"] },
  { code: "VENDOR", name: "Vendor", roleCodes: ["VENDOR"] },
  { code: "REVIEWER", name: "Reviewer", roleCodes: ["REVIEWER"] },
];

const at = (type: string, code: string, extra: Partial<Assignment> = {}): Assignment => ({
  key: code,
  boundary: { type, code },
  groupKeys: [],
  isRemoved: false,
  isOpen: true,
  ...extra,
});
const convert = (assignments: Assignment[], heldGroupKeys: string[], places = hierarchy as Partial<typeof hierarchy>) =>
  toJurisdictions(t, assignments, { groups, heldGroupKeys, orgRoles, hierarchy: places });

describe("boundaryPath", () => {
  it("finds every level above the boundary", () => {
    expect(boundaryPath({ type: "Block", code: "B1" }, hierarchy)).toEqual({
      Block: "B1",
      District: "BLR",
      State: "KA",
      Country: "India",
    });
  });

  it("is empty for a boundary that is no longer listed", () => {
    expect(boundaryPath({ type: "Block", code: "GONE" }, hierarchy)).toEqual({});
    expect(boundaryPath(undefined, hierarchy)).toEqual({});
  });
});

describe("toAssignments", () => {
  it("turns stored role codes back into role groups, and keeps 'every role' as it is", () => {
    const [scoped, everyRole] = toAssignments(
      [
        { id: "j1", boundary: "KA", boundaryType: "State", roles: [{ code: "ASSESSOR" }, { code: "COMPLAINANT" }] },
        { id: "j2", boundary: "KA", boundaryType: "State", roles: null },
      ],
      groups,
    );
    expect(scoped).toEqual(expect.objectContaining({ key: "j1", boundary: { code: "KA", type: "State" }, groupKeys: ["CRM"] }));
    expect(everyRole.groupKeys).toEqual([]);
  });
});

describe("pruneAssignmentGroups", () => {
  it("takes off the groups the user no longer holds, leaving 'every role' when none is left", () => {
    const pruned = pruneAssignmentGroups([at("State", "KA", { groupKeys: ["SPOC", "CRM"] }), at("State", "KA", { groupKeys: ["CRM"] })], ["SPOC"]);
    expect(pruned.map((assignment) => assignment.groupKeys)).toEqual([["SPOC"], []]);
  });
});

describe("toJurisdictions", () => {
  it("ignores a new card left empty", () => {
    const result = convert([at("State", "KA"), at("State", "new", { boundary: undefined })], ["SPOC"]);
    expect(result).toEqual({ jurisdictions: [expect.objectContaining({ boundary: "KA" })] });
  });

  it("sends a new place with an explicit empty role list for every role", () => {
    expect(convert([at("State", "KA")], ["SPOC"])).toEqual({
      jurisdictions: [
        { hierarchy: "SELCO", tenantId: "in", boundary: "KA", boundaryType: "State", isActive: true, roles: [] },
      ],
    });
  });

  it("names every role of the groups it is limited to, including one MDMS doesn't describe", () => {
    const result = convert([at("State", "KA", { groupKeys: ["CRM"] }), at("Country", "India")], ["SPOC", "CRM"]);
    expect(result).toEqual({
      jurisdictions: [
        expect.objectContaining({ roles: [{ code: "ASSESSOR", name: "Assessor" }, { code: "COMPLAINANT" }] }),
        expect.objectContaining({ roles: [] }),
      ],
    });
  });

  it("keeps a saved one's id when its place changes, and sends a removed one as inactive", () => {
    const saved = { id: "j1", code: "x", hierarchy: "SELCO", boundary: "KA", boundaryType: "State", tenantId: "in" } as OrgJurisdictionRecord;
    const result = convert(
      [at("Country", "India", { saved }), at("State", "KA", { saved: { ...saved, id: "j2" }, isRemoved: true })],
      ["SPOC"],
    );
    expect(result).toEqual({
      jurisdictions: [
        expect.objectContaining({ id: "j1", code: "x", boundary: "India", boundaryType: "Country", isActive: true }),
        expect.objectContaining({ id: "j2", boundary: "KA", isActive: false }),
      ],
    });
  });

  it("drops a role the user no longer holds from an assignment", () => {
    expect(convert([at("State", "KA", { groupKeys: ["SPOC", "CRM"] })], ["SPOC"])).toEqual({
      jurisdictions: [expect.objectContaining({ roles: [{ code: "SPOC", name: "State SPOC" }] })],
    });
  });

  it("gives a user whose roles don't depend on a place the whole country, naming their roles", () => {
    expect(convert([], ["REVIEWER"])).toEqual({
      jurisdictions: [
        expect.objectContaining({
          boundary: "India",
          boundaryType: "Country",
          isActive: true,
          roles: [{ code: "REVIEWER", name: "Reviewer" }],
        }),
      ],
    });
    expect(convert([], ["REVIEWER"], {})).toHaveProperty("error");
  });

  it.each<[string, Assignment[], string[], string]>([
    [
      "a saved assignment that lost its place",
      [at("State", "KA", { saved: { id: "j1" }, boundary: undefined })],
      ["SPOC"],
      "Select a location for every assignment, or remove it",
    ],
    ["only an empty new card", [at("State", "KA", { boundary: undefined })], ["SPOC"], "Add at least one assignment for this user"],
    ["no assignment", [], ["SPOC"], "Add at least one assignment for this user"],
    ["every assignment removed", [at("State", "KA", { isRemoved: true })], ["SPOC"], "Add at least one assignment for this user"],
    [
      "a level the role isn't allowed at",
      [at("State", "KA")],
      ["VENDOR"],
      "Vendor can't be assigned at State level. Choose another level, or limit the assignment to other roles.",
    ],
    [
      "a role no assignment covers",
      [at("State", "KA", { groupKeys: ["SPOC"] })],
      ["SPOC", "CRM"],
      "Assessor needs an assignment that applies to it",
    ],
  ])("refuses %s", (_case, assignments, held, error) => {
    expect(convert(assignments, held)).toEqual({ error });
  });

  it("doesn't check the level of a removed assignment or of a role that doesn't depend on a place", () => {
    expect(convert([at("State", "KA", { isRemoved: true }), at("Facility", "F1")], ["VENDOR", "REVIEWER"])).toHaveProperty(
      "jurisdictions",
    );
  });
});
