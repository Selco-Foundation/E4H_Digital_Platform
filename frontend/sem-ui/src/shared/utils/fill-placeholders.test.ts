import { describe, expect, it } from "vitest";
import { fillPlaceholders } from "./fill-placeholders";

describe("fillPlaceholders", () => {
  it("fills known names and leaves unknown ones", () => {
    expect(fillPlaceholders("Total: {{count}} {{ other }}", { count: 3 })).toBe("Total: 3 {{ other }}");
  });
});
