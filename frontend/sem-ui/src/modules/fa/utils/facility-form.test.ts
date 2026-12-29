import { describe, expect, it } from "vitest";
import type { TFunction } from "i18next";
import type { FacilityMasters } from "../types/facility";
import {
  createFacilitySchema,
  designTypesForCategory,
  fitToCategory,
  identifierFields,
  isMissingHealthId,
  toFacilityFormValues,
  toNewFacility,
  toUpdatedFacility,
  type FacilityFormValues,
} from "./facility-form";

const t = ((key: string) => key) as unknown as TFunction;

const health: FacilityFormValues = {
  ...toFacilityFormValues(undefined),
  state: "S1",
  district: "D1",
  block: "B1",
  name: "PHC One",
  category: "HEALTH",
  type: "PHC",
  designType: "DT1",
  pocName: "Asha",
  pocPhone: "9999999999",
  hfrId: "HFR1",
};
const school: FacilityFormValues = { ...health, category: "EDUCATION", type: "SCHOOL", hfrId: "", pocUsername: "asha1" };

/** The fields the schema rejects. */
function invalidFields(values: FacilityFormValues) {
  const result = createFacilitySchema(t, values.category).safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.path[0]);
}

describe("createFacilitySchema", () => {
  it("accepts a filled-in facility of either kind", () => {
    expect(invalidFields(health)).toEqual([]);
    expect(invalidFields(school)).toEqual([]);
  });

  it("requires the marked fields", () => {
    expect(invalidFields({ ...health, block: "", name: " ", type: "", designType: "", pocName: "" })).toEqual([
      "block",
      "name",
      "type",
      "designType",
      "pocName",
    ]);
  });

  it("requires a PoC username only outside HEALTH", () => {
    expect(invalidFields({ ...school, pocUsername: "" })).toContain("pocUsername");
    expect(invalidFields({ ...health, pocUsername: "" })).toEqual([]);
  });

  it.each([
    ["pocName", "Asha @ PHC"],
    ["pocPhone", "12345"],
    ["pocEmail", "not-an-email"],
    ["hfrId", "HFR 1"],
    ["ninId", "NIN 1"],
    ["latitude", "91"],
    ["longitude", "181"],
  ])("rejects %s %j", (field, value) => {
    expect(invalidFields({ ...health, [field]: value })).toEqual([field]);
  });

  it("accepts coordinates at the edge of the map, and none at all", () => {
    expect(invalidFields({ ...health, latitude: "-90", longitude: "180.0" })).toEqual([]);
  });
});

describe("isMissingHealthId", () => {
  it("needs an HFR ID or a NIN for HEALTH only", () => {
    expect(isMissingHealthId({ ...health, hfrId: "" })).toBe(true);
    expect(isMissingHealthId({ ...health, hfrId: "", ninId: "N1" })).toBe(false);
    expect(isMissingHealthId(school)).toBe(false);
  });
});

describe("the options of a category", () => {
  const masters: FacilityMasters = {
    categories: [],
    types: [{ code: "PHC", name: "PHC", facilityCategory: "HEALTH" }],
    designTypes: [
      { code: "DT1", name: "One", facilityCategories: ["HEALTH"] },
      { code: "DT2", name: "Two" },
    ],
  };

  it("falls back to the design types tied to no category", () => {
    expect(designTypesForCategory(masters.designTypes, "HEALTH").map((row) => row.code)).toEqual(["DT1"]);
    expect(designTypesForCategory(masters.designTypes, "EDUCATION").map((row) => row.code)).toEqual(["DT2"]);
  });

  it("drops a pick the category doesn't offer", () => {
    expect(fitToCategory(health, masters)).toEqual({ type: "PHC", designType: "DT1" });
    expect(fitToCategory({ ...health, category: "EDUCATION" }, masters)).toEqual({ type: "", designType: "" });
  });

  it("asks for no identifier until a category is picked", () => {
    expect(identifierFields("")).toEqual([]);
  });
});

describe("toNewFacility", () => {
  it("sends the block, the picked vendor and only the category's identifiers", () => {
    const facility = toNewFacility({ ...health, pocUsername: "typed-before", vendorCode: "V1", latitude: "12.5" });
    expect(facility).toEqual(
      expect.objectContaining({ blockBoundaryCode: "B1", vendor_code: "V1", hfr_id: "HFR1", isActive: true }),
    );
    expect(facility.facility_poc_username).toBeUndefined();
    expect(facility.address).toEqual(expect.objectContaining({ latitude: 12.5 }));
    expect(facility.address).not.toHaveProperty("longitude");
    expect(toNewFacility(health)).not.toHaveProperty("vendor_code");
  });
});

describe("toUpdatedFacility", () => {
  const stored = { facility_id: "FAC-1", extra: "kept", hfr_id: "HFR1", facility_poc_email: null };

  it("keeps the rest of the stored record and sends the block only when it moves", () => {
    const update = toUpdatedFacility(stored, health, null);
    expect(update).toEqual(expect.objectContaining({ facility_id: "FAC-1", extra: "kept", facility_poc_email: null }));
    expect(update).not.toHaveProperty("blockBoundaryCode");
    expect(toUpdatedFacility(stored, health, "B2").blockBoundaryCode).toBe("B2");
  });

  it("sends a cleared identifier as empty, and never marks a closed facility O&M ready", () => {
    const update = toUpdatedFacility(stored, { ...health, hfrId: "", isOperational: "NO", isOnmReady: "YES" }, null);
    expect(update).toEqual(expect.objectContaining({ hfr_id: "", isActive: false, isOnmReady: false }));
    expect(update).not.toHaveProperty("facility_poc_username");
  });
});
