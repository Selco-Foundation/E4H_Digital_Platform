import { describe, expect, it } from "vitest";
import {
  canCreateIncident,
  canReviewMobileChanges,
  defaultReporterType,
  defaultsToAssignedToMe,
  hasImAccess,
  hasRole,
  IM_ROLES,
  isFacilityUser,
  usesSingleRaiseForm,
} from "./access";

describe("IM_ROLES", () => {
  it("contains exactly the E4H IM role codes", () => {
    expect(IM_ROLES).toEqual([
      "COMPLAINT_RESOLVER",
      "COMPLAINT_ASSESSOR",
      "COMPLAINANT",
      "COMPLAINT_CLOSER",
      "COMPLAINT",
      "COMPLAINT_FACILITATOR_1",
      "COMPLAINT_FACILITATOR_2",
      "VIEWER",
    ]);
  });
});

describe("usesSingleRaiseForm", () => {
  it("is on for a CRM user who can raise tickets", () => {
    expect(usesSingleRaiseForm([{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }, { code: "COMPLAINT_ASSESSOR" }])).toBe(true);
  });

  it("is off for a facility user, who gets the wizard", () => {
    expect(usesSingleRaiseForm([{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }])).toBe(false);
  });

  it("is off for a role that cannot raise tickets", () => {
    expect(usesSingleRaiseForm([{ code: "EMPLOYEE" }, { code: "COMPLAINT_ASSESSOR" }])).toBe(false);
  });
});

describe("defaultsToAssignedToMe", () => {
  it.each(["COMPLAINT_FACILITATOR_1", "COMPLAINT_FACILITATOR_2", "COMPLAINT_ASSESSOR", "COMPLAINT_RESOLVER"])(
    "returns true for %s",
    (code) => {
      expect(defaultsToAssignedToMe([{ code: "EMPLOYEE" }, { code }])).toBe(true);
    },
  );

  it("returns false for a complainant-only user", () => {
    expect(defaultsToAssignedToMe([{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }])).toBe(false);
  });

  it("returns false when roles is undefined", () => {
    expect(defaultsToAssignedToMe(undefined)).toBe(false);
  });
});

describe("hasRole", () => {
  it("returns true when a role with the given code is present", () => {
    expect(hasRole([{ code: "COMPLAINANT" }], "COMPLAINANT")).toBe(true);
  });

  it("returns true when only one of several roles matches", () => {
    expect(hasRole([{ code: "OTHER" }, { code: "COMPLAINANT" }], "COMPLAINANT")).toBe(true);
  });

  it("returns false when no role matches", () => {
    expect(hasRole([{ code: "OTHER" }], "COMPLAINANT")).toBe(false);
  });

  it("returns false for an empty roles array", () => {
    expect(hasRole([], "COMPLAINANT")).toBe(false);
  });

  it("returns false when roles is undefined", () => {
    expect(hasRole(undefined, "COMPLAINANT")).toBe(false);
  });
});

describe("hasImAccess", () => {
  it("returns true when a role matches an IM role code", () => {
    expect(hasImAccess([{ code: "COMPLAINT_ASSESSOR" }])).toBe(true);
  });

  it("returns true when only one of several roles matches", () => {
    expect(hasImAccess([{ code: "SOME_OTHER_ROLE" }, { code: "VIEWER" }])).toBe(true);
  });

  it("returns false when no role matches", () => {
    expect(hasImAccess([{ code: "SOME_OTHER_ROLE" }])).toBe(false);
  });

  it("returns false for an empty roles array", () => {
    expect(hasImAccess([])).toBe(false);
  });

  it("returns false when roles is undefined", () => {
    expect(hasImAccess(undefined)).toBe(false);
  });

  it("returns false when a role has no code", () => {
    expect(hasImAccess([{}])).toBe(false);
  });
});


describe("canCreateIncident", () => {
  it("returns true for a COMPLAINANT", () => {
    expect(canCreateIncident([{ code: "COMPLAINANT" }])).toBe(true);
  });

  it("returns false for a role outside the allowed set", () => {
    expect(canCreateIncident([{ code: "COMPLAINT_ASSESSOR" }])).toBe(false);
    expect(canCreateIncident([{ code: "VIEWER" }])).toBe(false);
  });

  it("returns false when roles is undefined", () => {
    expect(canCreateIncident(undefined)).toBe(false);
  });
});

describe("isFacilityUser / defaultReporterType", () => {
  it("treats a complainant with no other IM role as a facility user, defaulting to By Me (HCR)", () => {
    const roles = [{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }];
    expect(isFacilityUser(roles)).toBe(true);
    expect(defaultReporterType(roles)).toBe("HCR");
  });

  it("does not treat a complainant who is also CRM as a facility user", () => {
    const roles = [{ code: "COMPLAINANT" }, { code: "COMPLAINT_ASSESSOR" }];
    expect(isFacilityUser(roles)).toBe(false);
    expect(defaultReporterType(roles)).toBeUndefined();
  });

  it("needs the COMPLAINANT role", () => {
    expect(isFacilityUser([{ code: "EMPLOYEE" }])).toBe(false);
    expect(isFacilityUser([])).toBe(false);
    expect(isFacilityUser(undefined)).toBe(false);
  });
});

describe("canReviewMobileChanges", () => {
  it("is true only for a CRM (COMPLAINT_ASSESSOR)", () => {
    expect(canReviewMobileChanges([{ code: "COMPLAINANT" }, { code: "COMPLAINT_ASSESSOR" }])).toBe(true);
    expect(canReviewMobileChanges([{ code: "COMPLAINANT" }])).toBe(false);
    expect(canReviewMobileChanges(undefined)).toBe(false);
  });
});
