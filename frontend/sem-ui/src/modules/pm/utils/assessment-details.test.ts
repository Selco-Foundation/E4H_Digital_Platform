import { describe, expect, it } from "vitest";
import type { AssessmentFacility } from "../types/assessment-details";
import {
  assessmentStatusTone,
  buildFacilityDecisions,
  canAssignForOnSite,
  canBulkAssignOnSite,
  canBulkMarkResult,
  canCompleteAssessmentPlan,
  EMPTY_ASSESSMENT_FILTERS,
  evaluateMarkResultScenario,
  hasAssessmentFilters,
  isUnanimousOverride,
  pruneFacilityTypes,
  toAssessmentFacility,
  toAssessmentSummary,
  toFacilityFilterQuery,
  typesOfCategories,
} from "./assessment-details";

const facility = (overrides: Partial<AssessmentFacility> = {}): AssessmentFacility => ({
  id: "pf1",
  name: "PHC Arrah",
  facilityType: "PHC",
  district: "Bhojpur",
  block: "Arrah",
  remoteStatus: "QUALIFIED",
  onSiteStatus: "QUALIFIED",
  result: "PENDING",
  ...overrides,
});

describe("toAssessmentFacility", () => {
  it("maps a plan facility, treating a missing assessment status as not started", () => {
    expect(
      toAssessmentFacility({
        planFacilityId: "pf1",
        facilityName: "PHC Arrah",
        facilityType: "PHC",
        district: "Bhojpur",
        block: "Arrah",
        phoneStatus: null,
        fieldStatus: "PENDING",
        overallStatus: null,
      }),
    ).toEqual({
      id: "pf1",
      name: "PHC Arrah",
      facilityType: "PHC",
      district: "Bhojpur",
      block: "Arrah",
      remoteStatus: "NOT_INITIATED",
      onSiteStatus: "PENDING",
      result: "",
    });
  });
});

describe("toAssessmentSummary", () => {
  it("reads the counts from the plan, with 0 for any missing", () => {
    expect(
      toAssessmentSummary({
        id: "ap1",
        healthFacilityCount: 12,
        metrics: { remoteAssessmentDone: 4, remoteAssessmentTotal: 12, eligible: 3 },
      }),
    ).toEqual({
      totalFacilities: 12,
      remoteAssessmentDone: 4,
      remoteAssessmentTotal: 12,
      onSiteAssessmentDone: 0,
      onSiteAssessmentAssigned: 0,
      eligible: 3,
      notEligible: 0,
    });
  });
});

describe("canCompleteAssessmentPlan", () => {
  const plan = { id: "ap1", status: "ACTIVE", healthFacilityCount: 3, metrics: { eligible: 2, notEligible: 1 } };

  it("allows an active plan whose every facility has a result", () => {
    expect(canCompleteAssessmentPlan(plan)).toBe(true);
  });

  it("refuses while a facility has no result, a plan with no facilities, and a plan that isn't active", () => {
    expect(canCompleteAssessmentPlan({ ...plan, metrics: { eligible: 2 } })).toBe(false);
    expect(canCompleteAssessmentPlan({ ...plan, healthFacilityCount: 0, metrics: {} })).toBe(false);
    expect(canCompleteAssessmentPlan({ ...plan, status: "CLOSED" })).toBe(false);
    expect(canCompleteAssessmentPlan({ ...plan, status: "DRAFT" })).toBe(false);
    expect(canCompleteAssessmentPlan(undefined)).toBe(false);
  });
});

describe("canAssignForOnSite", () => {
  it("needs a remote verdict, an on-site assessment not started and no result", () => {
    expect(canAssignForOnSite(facility({ remoteStatus: "NOT_QUALIFIED", onSiteStatus: "NOT_INITIATED" }))).toBe(true);
    expect(canAssignForOnSite(facility({ remoteStatus: "PENDING", onSiteStatus: "NOT_INITIATED" }))).toBe(false);
    expect(canAssignForOnSite(facility({ onSiteStatus: "PENDING" }))).toBe(false);
    expect(canAssignForOnSite(facility({ onSiteStatus: "NOT_INITIATED", result: "ELIGIBLE" }))).toBe(false);
  });

  it("allows the bulk action only when every ticked facility qualifies", () => {
    const ready = facility({ onSiteStatus: "NOT_INITIATED" });
    expect(canBulkAssignOnSite([ready, { ...ready, id: "pf2" }])).toBe(true);
    expect(canBulkAssignOnSite([ready, facility({ id: "pf2" })])).toBe(false);
    expect(canBulkAssignOnSite([])).toBe(false);
  });
});

describe("canBulkMarkResult", () => {
  it("needs every ticked facility to have some other result", () => {
    expect(canBulkMarkResult([facility(), facility({ id: "pf2", result: "NOT_ELIGIBLE" })], "ELIGIBLE")).toBe(true);
    expect(canBulkMarkResult([facility(), facility({ id: "pf2", result: "ELIGIBLE" })], "ELIGIBLE")).toBe(false);
    expect(canBulkMarkResult([], "ELIGIBLE")).toBe(false);
  });
});

describe("isUnanimousOverride", () => {
  it("is a result against both assessments", () => {
    expect(isUnanimousOverride(facility(), "NOT_ELIGIBLE")).toBe(true);
    expect(isUnanimousOverride(facility(), "ELIGIBLE")).toBe(false);
    expect(
      isUnanimousOverride(facility({ remoteStatus: "NOT_QUALIFIED", onSiteStatus: "NOT_QUALIFIED" }), "ELIGIBLE"),
    ).toBe(true);
    expect(isUnanimousOverride(facility({ onSiteStatus: "NOT_QUALIFIED" }), "NOT_ELIGIBLE")).toBe(false);
  });
});

describe("evaluateMarkResultScenario", () => {
  it("blocks first while any remote assessment has no verdict", () => {
    expect(evaluateMarkResultScenario([facility(), facility({ remoteStatus: "PENDING_NO_ANSWER" })], "NOT_ELIGIBLE")).toBe(
      "BLOCK_REMOTE_PENDING",
    );
    expect(evaluateMarkResultScenario([facility({ remoteStatus: "NOT_INITIATED" })], "ELIGIBLE")).toBe(
      "BLOCK_REMOTE_PENDING",
    );
  });

  it("asks a reason when every facility overrides both assessments, and refuses a mix", () => {
    expect(evaluateMarkResultScenario([facility(), facility({ id: "pf2" })], "NOT_ELIGIBLE")).toBe("REASON_REQUIRED");
    expect(
      evaluateMarkResultScenario([facility(), facility({ id: "pf2", onSiteStatus: "PENDING" })], "NOT_ELIGIBLE"),
    ).toBe("BULK_NOT_SUPPORTED");
  });

  it("warns about a pending on-site assessment before one never started", () => {
    expect(
      evaluateMarkResultScenario(
        [facility({ onSiteStatus: "NOT_INITIATED" }), facility({ id: "pf2", onSiteStatus: "PENDING" })],
        "ELIGIBLE",
      ),
    ).toBe("WARN_ONSITE_PENDING");
    expect(evaluateMarkResultScenario([facility({ onSiteStatus: "NOT_INITIATED" })], "ELIGIBLE")).toBe(
      "WARN_ONSITE_NOT_INITIATED",
    );
  });

  it("otherwise just confirms", () => {
    expect(evaluateMarkResultScenario([facility()], "ELIGIBLE")).toBe("PROCEED");
  });
});

describe("buildFacilityDecisions", () => {
  it("sends each facility for an on-site assessment", () => {
    expect(buildFacilityDecisions(["pf1", "pf2"], "ASSIGN_ONSITE")).toEqual([
      { planFacilityId: "pf1", assignForField: true },
      { planFacilityId: "pf2", assignForField: true },
    ]);
  });

  it("sets the result, with the reason only when one was given", () => {
    expect(buildFacilityDecisions(["pf1"], "ELIGIBLE")).toEqual([{ planFacilityId: "pf1", overallStatus: "ELIGIBLE" }]);
    expect(buildFacilityDecisions(["pf1"], "NOT_ELIGIBLE", "  No roof space ")).toEqual([
      { planFacilityId: "pf1", overallStatus: "NOT_ELIGIBLE", remarks: "No roof space" },
    ]);
  });
});

describe("filters", () => {
  it("sends only the picked lists, under the search's names", () => {
    expect(
      toFacilityFilterQuery({ ...EMPTY_ASSESSMENT_FILTERS, district: ["D1"], remoteStatus: ["QUALIFIED"], result: ["ELIGIBLE"] }),
    ).toEqual({ districts: ["D1"], phoneStatuses: ["QUALIFIED"], overallStatuses: ["ELIGIBLE"] });
    expect(toFacilityFilterQuery(EMPTY_ASSESSMENT_FILTERS)).toEqual({});
  });

  it("knows when anything is picked", () => {
    expect(hasAssessmentFilters(EMPTY_ASSESSMENT_FILTERS)).toBe(false);
    expect(hasAssessmentFilters({ ...EMPTY_ASSESSMENT_FILTERS, onSiteStatus: ["PENDING"] })).toBe(true);
  });

  const types = [
    { code: "PHC", facilityCategory: "PRIMARY" },
    { code: "CHC", facilityCategory: "PRIMARY" },
    { code: "DH", facilityCategory: "SECONDARY" },
  ];

  it("offers the picked categories' types, or every type while none is picked", () => {
    expect(typesOfCategories(types, ["SECONDARY"]).map((type) => type.code)).toEqual(["DH"]);
    expect(typesOfCategories(types, [])).toBe(types);
  });

  it("drops picked types whose category was dropped", () => {
    expect(pruneFacilityTypes(["PHC", "DH"], types, ["PRIMARY"])).toEqual(["PHC"]);
    expect(pruneFacilityTypes(["PHC", "DH"], types, [])).toEqual(["PHC", "DH"]);
  });
});

describe("assessmentStatusTone", () => {
  it("colours verdicts, waiting and not started", () => {
    expect(assessmentStatusTone("QUALIFIED")).toBe("approved");
    expect(assessmentStatusTone("ELIGIBLE")).toBe("approved");
    expect(assessmentStatusTone("NOT_QUALIFIED")).toBe("rejected");
    expect(assessmentStatusTone("NOT_ELIGIBLE")).toBe("rejected");
    expect(assessmentStatusTone("PENDING_WRONG_NUMBER")).toBe("flagged");
    expect(assessmentStatusTone("NOT_INITIATED")).toBe("neutral");
  });
});
