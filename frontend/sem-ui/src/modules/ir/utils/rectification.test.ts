import { describe, expect, it } from "vitest";
import { isRectificationSite } from "./rectification";

describe("isRectificationSite", () => {
  it("reads the activity facility's flat flag", () => {
    expect(isRectificationSite({ rectificationSite: true })).toBe(true);
    expect(isRectificationSite({ rectificationSite: false })).toBe(false);
  });

  it("accepts the truthy text values field-planner and ingestion accept", () => {
    expect(isRectificationSite({ rectificationSite: "Yes" })).toBe(true);
    expect(isRectificationSite({ rectificationSite: " TRUE " })).toBe(true);
    expect(isRectificationSite({ rectificationSite: "1" })).toBe(true);
    expect(isRectificationSite({ rectificationSite: "no" })).toBe(false);
  });

  it("reads the field plan facility's key/value fields", () => {
    expect(isRectificationSite({ fields: [{ key: "other", value: "x" }, { key: "rectificationSite", value: "Yes" }] })).toBe(
      true,
    );
    expect(isRectificationSite({ fields: [{ key: "rectificationSite", value: "No" }] })).toBe(false);
  });

  it("is false without details or a flag", () => {
    expect(isRectificationSite(undefined)).toBe(false);
    expect(isRectificationSite(null)).toBe(false);
    expect(isRectificationSite({ systemType: "S1" })).toBe(false);
  });
});
