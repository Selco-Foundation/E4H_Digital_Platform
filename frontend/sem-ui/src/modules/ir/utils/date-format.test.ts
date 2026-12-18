import { describe, expect, it } from "vitest";
import { formatEpochDdMmYyyy, formatEpochMmDdYyyy } from "./date-format";

describe("formatEpochMmDdYyyy", () => {
  it("formats as month/day/year with zero padding", () => {
    expect(formatEpochMmDdYyyy(new Date(2026, 10, 3).getTime())).toBe("11/03/2026");
  });

  it("shows a dash when there is no date", () => {
    expect(formatEpochMmDdYyyy(undefined)).toBe("-");
    expect(formatEpochMmDdYyyy(0)).toBe("-");
  });
});

describe("formatEpochDdMmYyyy", () => {
  it("formats as day/month/year with zero padding", () => {
    expect(formatEpochDdMmYyyy(new Date(2026, 10, 3).getTime())).toBe("03/11/2026");
  });

  it("shows a dash when there is no date", () => {
    expect(formatEpochDdMmYyyy(undefined)).toBe("-");
  });
});
