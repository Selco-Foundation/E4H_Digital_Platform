import { describe, expect, it } from "vitest";
import { buildSummaryRoleFilters } from "./inbox-defaults";
import type { AuthUser } from "@/shared";

const scopedUser: AuthUser = { uuid: "user-1", roles: [{ code: "LIVELIHOOD_VENDOR" }] };
const unscopedUser: AuthUser = { uuid: "user-3", roles: [{ code: "LIVELIHOOD_POC" }] };

describe("buildSummaryRoleFilters", () => {
  it("returns { assignee: uuid } for an assignee-scoped user", () => {
    expect(buildSummaryRoleFilters(scopedUser)).toEqual({ assignee: "user-1" });
  });

  it("returns {} for a user without an assignee-scoped role", () => {
    expect(buildSummaryRoleFilters(unscopedUser)).toEqual({});
  });

  it.each([[null], [undefined]])("returns {} when user is %s", (user) => {
    expect(buildSummaryRoleFilters(user)).toEqual({});
  });
});
