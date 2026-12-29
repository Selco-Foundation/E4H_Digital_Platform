import { describe, expect, it } from "vitest";
import { toOptionalStrings, toPagedSearch } from "./paged-search";

describe("toPagedSearch", () => {
  it("keeps a usable page, and a numeric search as text", () => {
    expect(toPagedSearch({ search: 42, pageOffset: "20", pageSize: 20 })).toEqual({
      search: "42",
      pageOffset: 20,
      pageSize: 20,
    });
  });

  it("falls back to the first page", () => {
    expect(toPagedSearch({ pageOffset: 1.5, pageSize: 3 })).toEqual({ search: undefined, pageOffset: 0, pageSize: 10 });
  });
});

describe("toOptionalStrings", () => {
  it("keeps the usable entries, and is undefined with none", () => {
    expect(toOptionalStrings(["A", 1, null, ""])).toEqual(["A", "1"]);
    expect(toOptionalStrings("A")).toBeUndefined();
    expect(toOptionalStrings([])).toBeUndefined();
  });
});
