import { describe, expect, it } from "vitest";
import {
  effectiveBoundary,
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

  it("clears every level below a picked state, keeping the rest", () => {
    const query = { state: "S1", district: "D1", block: "B1", facility: "F1", applicationStatus: "RESOLVED" };
    expect(setInboxFilter(query, "state", ["S2"])).toEqual({ state: "S2", applicationStatus: "RESOLVED" });
  });

  it("keeps the levels above when the facility changes", () => {
    expect(setInboxFilter({ block: "B1", facility: "F1" }, "facility", ["F2"])).toEqual({
      block: "B1",
      facility: "F2",
    });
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

describe("effectiveBoundary", () => {
  const one = [{ value: "S1", label: "State 1" }];

  it("prefers what was picked, then a lone option", () => {
    expect(effectiveBoundary("S9", one)).toBe("S9");
    expect(effectiveBoundary(undefined, one)).toBe("S1");
    expect(effectiveBoundary(undefined, [...one, { value: "S2", label: "State 2" }])).toBeUndefined();
  });
});
