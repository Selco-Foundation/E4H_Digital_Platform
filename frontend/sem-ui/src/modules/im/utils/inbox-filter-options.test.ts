import { describe, expect, it } from "vitest";
import {
  facilityBoundaryCriteria,
  narrowBoundaries,
  setGeographyFilter,
  setInboxFilter,
  splitCodes,
  toBoundaryOptions,
} from "./inbox-filter-options";

/** A translator that knows every key, so labels show which key was asked for. */
const echo = (key: string) => `t:${key}`;

describe("splitCodes", () => {
  it("splits on commas and drops blanks", () => {
    expect(splitCodes("A,,B")).toEqual(["A", "B"]);
    expect(splitCodes(undefined)).toEqual([]);
  });
});

describe("setInboxFilter", () => {
  it("joins the picked codes and keeps unrelated filters", () => {
    expect(setInboxFilter({ applicationStatus: "RESOLVED" }, "facility", ["F1", "F2"])).toEqual({
      applicationStatus: "RESOLVED",
      facility: "F1,F2",
    });
  });

  it("removes the filter when nothing is picked", () => {
    expect(setInboxFilter({ facility: "F1" }, "facility", [])).toEqual({});
  });

  it("leaves the other levels alone", () => {
    expect(setInboxFilter({ block: "B1", facility: "F1" }, "facility", ["F2"])).toEqual({
      block: "B1",
      facility: "F2",
    });
  });
});

const HIERARCHY = {
  districts: [
    { code: "D1", parentCode: "S1" },
    { code: "D2", parentCode: "S2" },
  ],
  blocks: [
    { code: "B1", parentCode: "D1" },
    { code: "B2", parentCode: "D2" },
  ],
  facilities: [
    { code: "F1", parentCode: "B1" },
    { code: "F2", parentCode: "B2" },
  ],
};

const codes = (nodes: Array<{ code: string }>) => nodes.map((node) => node.code);

describe("narrowBoundaries", () => {
  it("offers everything while nothing is picked", () => {
    const narrowed = narrowBoundaries(HIERARCHY, undefined);

    expect(codes(narrowed.districts)).toEqual(["D1", "D2"]);
    expect(codes(narrowed.facilities)).toEqual(["F1", "F2"]);
  });

  it("follows a picked state all the way down", () => {
    const narrowed = narrowBoundaries(HIERARCHY, { state: "S2" });

    expect(codes(narrowed.districts)).toEqual(["D2"]);
    expect(codes(narrowed.blocks)).toEqual(["B2"]);
    expect(codes(narrowed.facilities)).toEqual(["F2"]);
  });
});

describe("setGeographyFilter", () => {
  it("drops the picks below that no longer fit", () => {
    const query = { district: "D1", block: "B1", facility: "F1", applicationStatus: "RESOLVED" };

    expect(setGeographyFilter(query, "state", ["S2"], HIERARCHY)).toEqual({
      state: "S2",
      applicationStatus: "RESOLVED",
    });
  });

  it("keeps every child pick when the parent is unticked altogether", () => {
    expect(setGeographyFilter({ district: "D1", block: "B1" }, "district", [], HIERARCHY)).toEqual({ block: "B1" });
  });
});

describe("facilityBoundaryCriteria", () => {
  const grants = [
    { boundary: "S1", boundaryType: "State" },
    { boundary: "B9", boundaryType: "Block" },
    { boundary: "-" },
  ];

  it("searches the lowest level picked", () => {
    expect(facilityBoundaryCriteria({ state: "S1", block: "B1,B2" }, grants)).toEqual({ block: ["B1", "B2"] });
  });

  it("otherwise searches the caller's jurisdictions as one union", () => {
    expect(facilityBoundaryCriteria(undefined, grants)).toEqual({ block: ["S1", "B9"] });
  });

  it("sends no boundary for a country jurisdiction, and nothing to search without any", () => {
    expect(facilityBoundaryCriteria(undefined, [{ boundary: "IN", boundaryType: "Country" }])).toEqual({});
    expect(facilityBoundaryCriteria(undefined, [])).toBeUndefined();
  });
});

describe("toBoundaryOptions", () => {
  const nodes = [
    { code: "D2", parentCode: "S1" },
    { code: "D1", parentCode: "S1" },
    { code: "D1", parentCode: "S1" },
    { code: "D3", parentCode: "S2" },
  ];

  it("falls back to the code when a boundary has no translation", () => {
    expect(toBoundaryOptions([{ code: "D1", parentCode: "S1" }], (key) => key)).toEqual([{ value: "D1", label: "D1" }]);
  });

  it("lists each boundary once, labelled by its Boundary_ key", () => {
    expect(toBoundaryOptions(nodes, echo).map((option) => option.label)).toEqual([
      "t:Boundary_D1",
      "t:Boundary_D2",
      "t:Boundary_D3",
    ]);
  });

  it("keeps only the children of the parent asked for", () => {
    expect(toBoundaryOptions(nodes, echo, "S2")).toEqual([{ value: "D3", label: "t:Boundary_D3" }]);
  });
});
