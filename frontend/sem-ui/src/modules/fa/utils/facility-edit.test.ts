import { describe, expect, it } from "vitest";
import { facilityEdit } from "./facility-edit";
import { toFacilityFormValues } from "./facility-form";

const before = {
  ...toFacilityFormValues(undefined),
  category: "HEALTH",
  state: "S1",
  district: "D1",
  block: "B1",
  hfrId: "HFR1",
  ninId: "NIN1",
};

describe("facilityEdit", () => {
  it("has nothing to confirm when only other fields change", () => {
    expect(facilityEdit(before, { ...before, name: "New name" })).toEqual({
      changes: [],
      loginChange: null,
      newBlock: null,
    });
  });

  it("changes the login to the NIN when the HFR ID is cleared, and to nothing when both are", () => {
    expect(facilityEdit(before, { ...before, hfrId: "" }).loginChange).toEqual({ from: "HFR1", to: "NIN1" });
    expect(facilityEdit(before, { ...before, hfrId: "", ninId: "" }).loginChange).toEqual({ from: "HFR1", to: "" });
  });

  it("leaves the login alone when only the NIN behind an HFR ID changes", () => {
    const edit = facilityEdit(before, { ...before, ninId: "NIN2" });
    expect(edit.changes).toEqual([{ field: "ninId", from: "NIN1", to: "NIN2" }]);
    expect(edit.loginChange).toBeNull();
  });

  it("lists the district and block of a move and returns the new block", () => {
    const edit = facilityEdit(before, { ...before, district: "D2", block: "B2" });
    expect(edit.changes.map((change) => change.field)).toEqual(["district", "block"]);
    expect(edit.newBlock).toBe("B2");
  });
});
