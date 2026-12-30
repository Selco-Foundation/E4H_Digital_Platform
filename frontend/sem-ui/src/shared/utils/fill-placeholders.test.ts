import { describe, expect, it } from "vitest";
import { fillPlaceholders } from "./fill-placeholders";

describe("fillPlaceholders", () => {
  it("fills known placeholders and leaves unknown ones", () => {
    expect(fillPlaceholders("At {{facilityName}} by {{ who }}", { facilityName: "PHC" })).toBe("At PHC by {{ who }}");
  });
});
