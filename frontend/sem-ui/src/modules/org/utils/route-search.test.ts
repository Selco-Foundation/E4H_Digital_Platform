import { describe, expect, it } from "vitest";
import { toOrgListSearch, toOrgUsersSearch } from "./route-search";

describe("toOrgListSearch", () => {
  it("opens on page one with no filters", () => {
    expect(toOrgListSearch({})).toEqual({ pageOffset: 0, pageSize: 10 });
  });

  it("keeps valid filters, reading a numeric search as text", () => {
    expect(toOrgListSearch({ search: 42, status: "ACTIVE", pageOffset: 20, pageSize: 20 })).toEqual({
      search: "42",
      status: "ACTIVE",
      pageOffset: 20,
      pageSize: 20,
    });
  });

  it("ignores paging the table can't show", () => {
    expect(toOrgListSearch({ pageOffset: -10, pageSize: 5000 })).toEqual({ pageOffset: 0, pageSize: 10 });
    expect(toOrgListSearch({ pageOffset: "x", pageSize: 0 })).toEqual({ pageOffset: 0, pageSize: 10 });
  });
});

describe("toOrgUsersSearch", () => {
  it("keeps the picked roles and drops anything that isn't a list", () => {
    expect(toOrgUsersSearch({ roles: ["A", "", null, "B"] }).roles).toEqual(["A", "B"]);
    expect(toOrgUsersSearch({ roles: "A" }).roles).toBeUndefined();
    expect(toOrgUsersSearch({ roles: [] }).roles).toBeUndefined();
  });
});
