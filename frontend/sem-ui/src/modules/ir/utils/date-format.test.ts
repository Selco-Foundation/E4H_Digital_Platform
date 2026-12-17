import { describe, expect, it } from "vitest";
import { formatEpochMmDdYyyy } from "./date-format";

describe("formatEpochMmDdYyyy", () => {
  it("formats as month/day/year with zero padding", () => {
    expect(formatEpochMmDdYyyy(new Date(2026, 10, 3).getTime())).toBe("11/03/2026");
  });

  it("shows a dash when there is no date", () => {
    expect(formatEpochMmDdYyyy(undefined)).toBe("-");
    expect(formatEpochMmDdYyyy(0)).toBe("-");
  });
});
