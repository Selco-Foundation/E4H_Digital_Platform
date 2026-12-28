import { describe, expect, it } from "vitest";
import type { FacilityRegistryFilters } from "../types/facility-registry";
import { cascadeFacilityFilters, childrenOf, hasFacilityFilters, toFacilityListItem } from "./facility-registry";

const boundaries = {
  districts: [
    { code: "KA_BLR", parentCode: "KA" },
    { code: "TN_CHN", parentCode: "TN" },
  ],
  blocks: [
    { code: "KA_BLR_ANK", parentCode: "KA_BLR" },
    { code: "TN_CHN_TBM", parentCode: "TN_CHN" },
  ],
  facilities: [
    { code: "F_ANK", parentCode: "KA_BLR_ANK" },
    { code: "F_TBM", parentCode: "TN_CHN_TBM" },
  ],
};

const allPicked: FacilityRegistryFilters = {
  state: ["KA", "TN"],
  district: ["KA_BLR", "TN_CHN"],
  block: ["KA_BLR_ANK", "TN_CHN_TBM"],
  facility: ["F_ANK", "F_TBM"],
};

describe("toFacilityListItem", () => {
  it("reads the facility's id, name, places and PoC", () => {
    expect(
      toFacilityListItem({
        facility_id: "FAC/2026/53308",
        facility_name: "PHC Hosur",
        facility_poc_name: "Ravi",
        boundary: { state: "KA", district: "KA_BLR", block: "KA_BLR_ANK" },
      }),
    ).toEqual({
      id: "FAC/2026/53308",
      facilityName: "PHC Hosur",
      state: "KA",
      district: "KA_BLR",
      block: "KA_BLR_ANK",
      pocName: "Ravi",
    });
  });

  it("shows a missing name or PoC as a dash and missing places as empty", () => {
    expect(toFacilityListItem({ facility_id: "F1", facility_name: "", boundary: null })).toEqual({
      id: "F1",
      facilityName: "-",
      state: "",
      district: "",
      block: "",
      pocName: "-",
    });
  });
});

describe("childrenOf", () => {
  it("keeps the boundaries under the picked parents, and none while nothing is picked", () => {
    expect(childrenOf(boundaries.districts, ["TN"])).toEqual([{ code: "TN_CHN", parentCode: "TN" }]);
    expect(childrenOf(boundaries.districts, [])).toEqual([]);
  });
});

describe("cascadeFacilityFilters", () => {
  it("drops every pick below a removed state", () => {
    expect(cascadeFacilityFilters(allPicked, "state", ["KA"], boundaries)).toEqual({
      state: ["KA"],
      district: ["KA_BLR"],
      block: ["KA_BLR_ANK"],
      facility: ["F_ANK"],
    });
  });

  it("drops the blocks and facilities below a removed district, keeping the states", () => {
    expect(cascadeFacilityFilters(allPicked, "district", ["TN_CHN"], boundaries)).toEqual({
      state: ["KA", "TN"],
      district: ["TN_CHN"],
      block: ["TN_CHN_TBM"],
      facility: ["F_TBM"],
    });
  });

  it("changes only the facilities when a facility is picked", () => {
    expect(cascadeFacilityFilters(allPicked, "facility", ["F_ANK"], boundaries)).toEqual({
      ...allPicked,
      facility: ["F_ANK"],
    });
  });
});

describe("hasFacilityFilters", () => {
  it("is true once any level has a pick", () => {
    expect(hasFacilityFilters({ state: [], district: [], block: [], facility: [] })).toBe(false);
    expect(hasFacilityFilters({ state: [], district: [], block: ["KA_BLR_ANK"], facility: [] })).toBe(true);
  });
});
