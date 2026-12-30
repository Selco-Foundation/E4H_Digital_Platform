import { describe, expect, it } from "vitest";
import { narrowToJurisdiction, pmJurisdictionCodes } from "./jurisdiction";

const grant = (boundary: string, ...roles: string[]) => ({
  boundary,
  boundaryType: "District",
  ...(roles.length ? { roles: roles.map((code) => ({ code })) } : {}),
});

describe("pmJurisdictionCodes", () => {
  it("keeps the grants made for the Project Manager role and those made for every role", () => {
    expect(
      pmJurisdictionCodes([
        grant("PATNA", "PROJECT_MANAGER"),
        grant("GAYA"),
        grant("NALANDA", "FACILITY_ADMIN"),
        grant("SIWAN", "FACILITY_ADMIN", "PROJECT_MANAGER"),
      ]),
    ).toEqual(["PATNA", "GAYA", "SIWAN"]);
  });

  it("narrows nothing when no grant applies to the Project Manager role", () => {
    expect(pmJurisdictionCodes([grant("NALANDA", "FACILITY_ADMIN")])).toBeNull();
  });

  it("narrows nothing when the grants aren't known", () => {
    expect(pmJurisdictionCodes(undefined)).toBeNull();
    expect(pmJurisdictionCodes([])).toBeNull();
  });

  it("lists each place once and skips grants without a place", () => {
    expect(pmJurisdictionCodes([grant("PATNA"), grant("PATNA", "PROJECT_MANAGER"), grant("-"), grant("")])).toEqual([
      "PATNA",
    ]);
  });
});

describe("narrowToJurisdiction", () => {
  const project = {
    states: [{ code: "BR", parentCode: "" }],
    districts: [
      { code: "PATNA", parentCode: "BR" },
      { code: "GAYA", parentCode: "BR" },
    ],
    blocks: [
      { code: "PATNA_B1", parentCode: "PATNA" },
      { code: "GAYA_B1", parentCode: "GAYA" },
    ],
  };
  const areas = {
    states: [{ code: "BR", parentCode: "" }],
    districts: [{ code: "PATNA", parentCode: "BR" }],
    blocks: [{ code: "PATNA_B1", parentCode: "PATNA" }],
  };
  const nothingKept = new Set<string>();

  it("offers only the project's places inside the user's areas", () => {
    expect(narrowToJurisdiction(project, { areas, isLoading: false }, nothingKept)).toEqual({
      states: project.states,
      districts: [{ code: "PATNA", parentCode: "BR" }],
      blocks: [{ code: "PATNA_B1", parentCode: "PATNA" }],
    });
  });

  it("keeps places already on the record even outside the areas", () => {
    const narrowed = narrowToJurisdiction(project, { areas, isLoading: false }, new Set(["GAYA", "GAYA_B1"]));

    expect(narrowed.districts).toEqual(project.districts);
    expect(narrowed.blocks).toEqual(project.blocks);
  });

  it("offers nothing new while the areas load", () => {
    const narrowed = narrowToJurisdiction(project, { areas: null, isLoading: true }, new Set(["GAYA"]));

    expect(narrowed.districts).toEqual([{ code: "GAYA", parentCode: "BR" }]);
    expect(narrowed.blocks).toEqual([]);
  });

  it("leaves the project's places alone when nothing is narrowed", () => {
    expect(narrowToJurisdiction(project, { areas: null, isLoading: false }, nothingKept)).toBe(project);
    expect(narrowToJurisdiction(project, undefined, nothingKept)).toBe(project);
  });
});
