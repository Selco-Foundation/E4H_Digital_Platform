import { describe, expect, it } from "vitest";
import {
  emptyText,
  facilityLabel,
  fillPlaceholders,
  formatRequestDate,
  formatRequestNumber,
  lastColumnHeading,
  statusChipClass,
  statusFilterFor,
  statusLabel,
  tabLabel,
} from "./mobile-change-review";

const t = (key: string) => key;

describe("statusFilterFor", () => {
  it("filters on the tab's status, and on nothing for All", () => {
    expect(statusFilterFor("PENDING")).toEqual(["PENDING"]);
    expect(statusFilterFor("CANCELLED")).toEqual(["CANCELLED"]);
    expect(statusFilterFor("ALL")).toBeUndefined();
  });
});

describe("labels", () => {
  it("falls back to micro-ui's English text when a key is not translated", () => {
    expect(tabLabel(t, "ALL")).toBe("All");
    expect(emptyText(t, "PENDING")).toBe("No pending requests");
    expect(statusLabel(t, "REJECTED")).toBe("Rejected");
    expect(statusLabel(t, undefined)).toBe("-");
  });

  it("uses the translation when there is one", () => {
    const translated = (key: string) => (key === "MOBILE_CHANGE_TAB_PENDING" ? "Baaki" : key);
    expect(tabLabel(translated, "PENDING")).toBe("Baaki");
  });

  it("heads the last column by tab", () => {
    expect(lastColumnHeading(t, "PENDING")).toBe("Action");
    expect(lastColumnHeading(t, "APPROVED")).toBe("Remark");
    expect(lastColumnHeading(t, "ALL")).toBe("Action / Remark");
  });
});

describe("fillPlaceholders", () => {
  it("fills known names and leaves unknown ones", () => {
    expect(fillPlaceholders("Total: {{count}} {{ other }}", { count: 3 })).toBe("Total: 3 {{ other }}");
  });
});

describe("formatting", () => {
  it("formats dates as dd Mon yyyy and numbers with +91, with a dash when missing", () => {
    expect(formatRequestDate(new Date(2026, 11, 9).getTime())).toBe("09 Dec 2026");
    expect(formatRequestDate(undefined)).toBe("-");
    expect(formatRequestNumber("9845012345")).toBe("+91 9845012345");
    expect(formatRequestNumber(undefined)).toBe("-");
  });
});

describe("facilityLabel", () => {
  it("prefers the facility name, then the translated boundary, then the facility id", () => {
    expect(facilityLabel(t, { facilityName: "PHC One", boundaryCode: "B1", isPending: false })).toBe("PHC One");
    expect(facilityLabel((key) => (key === "Boundary_B1" ? "Hosakote" : key), { boundaryCode: "B1", isPending: false })).toBe(
      "Hosakote",
    );
    expect(facilityLabel(t, { boundaryCode: "B1", isPending: false })).toBe("B1");
    expect(facilityLabel(t, { facilityId: "F1", isPending: false })).toBe("F1");
    expect(facilityLabel(t, { isPending: false })).toBe("-");
  });
});

describe("statusChipClass", () => {
  it("uses the style guide's system colours per status", () => {
    expect(statusChipClass("PENDING")).toContain("bg-warning");
    expect(statusChipClass("APPROVED")).toContain("bg-chip-success");
    expect(statusChipClass("REJECTED")).toContain("text-destructive");
    expect(statusChipClass("CANCELLED")).toContain("bg-muted");
  });
});
