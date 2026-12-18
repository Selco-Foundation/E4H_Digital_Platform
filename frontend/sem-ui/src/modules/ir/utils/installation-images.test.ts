import { describe, expect, it } from "vitest";
import { criteriaForSystemType } from "./installation-images";

const entries = [
  {
    code: "EARTHING",
    short_title: "Earthing",
    required_count: 1,
    system_types: [
      { code: "OFF_GRID", order: 2 },
      { code: "ON_GRID", order: 1 },
    ],
  },
  {
    code: "SITE_VIEW",
    short_title: "Site view",
    description: "Whole site from the gate",
    required_count: 2,
    system_types: [{ code: "off_grid", order: "1" }],
  },
  { code: "METER", short_title: "Meter", system_types: [{ code: "ON_GRID", order: 2 }] },
];

describe("criteriaForSystemType", () => {
  it("keeps the images asked for the system type, in its order", () => {
    expect(criteriaForSystemType(entries, "OFF_GRID")).toEqual([
      { code: "SITE_VIEW", shortTitle: "Site view", description: "Whole site from the gate", requiredCount: 2 },
      { code: "EARTHING", shortTitle: "Earthing", description: undefined, requiredCount: 1 },
    ]);
  });

  it("asks for nothing without a system type", () => {
    expect(criteriaForSystemType(entries, undefined)).toEqual([]);
  });
});
