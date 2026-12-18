import { describe, expect, it } from "vitest";
import {
  availableReasonOptions,
  fillPlaceholders,
  hasAnyRejectionReason,
  isOtherReason,
  sortReasonOptions,
  toRejectionComments,
} from "./rejection-reasons";

describe("isOtherReason", () => {
  it("recognises Other and Others by code or name", () => {
    expect(isOtherReason("Others")).toBe(true);
    expect(isOtherReason({ code: "OTHER", name: "Something else" })).toBe(true);
    expect(isOtherReason({ code: "BLURRY", name: "Blurry photo" })).toBe(false);
    expect(isOtherReason(undefined)).toBe(false);
  });
});

describe("sortReasonOptions", () => {
  it("sorts alphabetically with Other last", () => {
    const sorted = sortReasonOptions([
      { code: "OTHER", name: "Other" },
      { code: "W", name: "Wrong count" },
      { code: "B", name: "Blurry photo" },
    ]);

    expect(sorted.map((option) => option.name)).toEqual(["Blurry photo", "Wrong count", "Other"]);
  });
});

describe("availableReasonOptions", () => {
  const options = [
    { code: "A", name: "A" },
    { code: "B", name: "B" },
  ];

  it("leaves out reasons the section already has, except the one being edited", () => {
    expect(availableReasonOptions(options, ["A"])).toEqual([{ code: "B", name: "B" }]);
    expect(availableReasonOptions(options, ["A"], "A")).toEqual(options);
  });
});

describe("hasAnyRejectionReason", () => {
  it("is true once any section has a reason", () => {
    expect(hasAnyRejectionReason({})).toBe(false);
    expect(hasAnyRejectionReason({ PANEL: [] })).toBe(false);
    expect(hasAnyRejectionReason({ PANEL: [{ id: "1", reason: "A", comment: "" }] })).toBe(true);
  });
});

describe("toRejectionComments", () => {
  it("sends one JSON comment per reason, tagged with its section", () => {
    const comments = toRejectionComments(
      {
        panel: [{ id: "1", reason: "Blurry", comment: "Retake" }],
        BATTERY: [],
        INSTALLATION_IMAGE_SITE: [{ id: "2", reason: "Other", comment: "Wrong site" }],
      },
      { panel: "Panel Summary" },
    );

    expect(comments).toEqual([
      {
        commentMessage: JSON.stringify({ reason: "Blurry", comment: "Retake", sectionLabel: "Panel Summary" }),
        assetType: "PANEL",
      },
      {
        commentMessage: JSON.stringify({
          reason: "Other",
          comment: "Wrong site",
          sectionLabel: "INSTALLATION_IMAGE_SITE",
        }),
        assetType: "INSTALLATION_IMAGE_SITE",
      },
    ]);
  });
});

describe("fillPlaceholders", () => {
  it("fills known placeholders and leaves unknown ones", () => {
    expect(fillPlaceholders("At {{facilityName}} by {{ who }}", { facilityName: "PHC" })).toBe("At PHC by {{ who }}");
  });
});
