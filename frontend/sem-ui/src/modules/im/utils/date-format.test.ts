import { describe, expect, it } from "vitest";
import { formatEpochDdMmYyyy, formatEpochToDate } from "./date-format";

describe("formatEpochDdMmYyyy", () => {
  it("formats an epoch ms timestamp as dd-mm-yyyy", () => {
    expect(formatEpochDdMmYyyy(new Date(2026, 8, 5).getTime())).toBe("05-09-2026");
  });

  it("returns a dash without a timestamp", () => {
    expect(formatEpochDdMmYyyy(undefined)).toBe("-");
  });
});

describe("formatEpochToDate", () => {
  it("formats an epoch ms timestamp as a 2-digit day, short month, and numeric year", () => {
    const epoch = new Date(2026, 0, 5).getTime();
    expect(formatEpochToDate(epoch)).toBe("05 Jan 2026");
  });

  it("returns a dash when epoch is undefined", () => {
    expect(formatEpochToDate(undefined)).toBe("-");
  });

  it("returns a dash when epoch is 0", () => {
    expect(formatEpochToDate(0)).toBe("-");
  });
});
