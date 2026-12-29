import { describe, expect, it } from "vitest";
import type { BoundaryHierarchy } from "@/shared";
import { boundaryNodes, setBoundaryFilter, toFacilityFilters, toFacilityListSearch } from "./facility-list";

const node = (code: string, parentCode = "") => ({ code, parentCode });
const hierarchy = {
  states: [node("S1"), node("S2")],
  districts: [node("D1", "S1"), node("D2", "S2")],
  blocks: [node("B1", "D1"), node("B2", "D2")],
  facilities: [node("F1", "B1"), node("F2", "B2")],
} as unknown as BoundaryHierarchy;

describe("toFacilityListSearch", () => {
  it("reads the filters and page from the URL and drops what is unusable", () => {
    expect(toFacilityListSearch({ search: 123, state: ["S1"], district: "D1", pageOffset: -5, pageSize: 7 })).toEqual({
      search: "123",
      state: ["S1"],
      district: undefined,
      block: undefined,
      facility: undefined,
      pageOffset: 0,
      pageSize: 10,
    });
  });
});

describe("boundaryNodes", () => {
  it("offers every state, and below that only what is under the picked parents", () => {
    expect(boundaryNodes("state", {}, hierarchy)).toHaveLength(2);
    expect(boundaryNodes("district", {}, hierarchy)).toEqual([]);
    expect(boundaryNodes("district", { state: ["S2"] }, hierarchy).map((entry) => entry.code)).toEqual(["D2"]);
  });
});

describe("setBoundaryFilter", () => {
  it("drops everything below that lost its parent, and keeps the rest", () => {
    const filters = { state: ["S1", "S2"], district: ["D1", "D2"], block: ["B1", "B2"], facility: ["F1", "F2"] };
    expect(setBoundaryFilter(filters, "state", ["S1"], hierarchy)).toEqual({
      state: ["S1"],
      district: ["D1"],
      block: ["B1"],
      facility: ["F1"],
    });
  });

  it("clears the levels below when a level is emptied", () => {
    const filters = { state: ["S1"], district: ["D1"], block: ["B1"] };
    expect(setBoundaryFilter(filters, "district", [], hierarchy)).toEqual({
      state: ["S1"],
      district: undefined,
      block: undefined,
      facility: undefined,
    });
  });
});

describe("toFacilityFilters", () => {
  it("sends only what was picked, with facilities as boundary codes", () => {
    expect(toFacilityFilters({ state: ["S1"], district: [], facility: ["F1"], search: "  phc " })).toEqual({
      state: ["S1"],
      boundaryCodes: ["F1"],
      searchText: "phc",
    });
    expect(toFacilityFilters({ search: "  " })).toEqual({});
  });
});
