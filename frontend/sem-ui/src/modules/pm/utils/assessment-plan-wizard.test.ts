import { describe, expect, it } from "vitest";
import type { AssessmentPlan } from "../types/assessment-plan";
import type { AssignableUser, AssignmentRow } from "../types/field-plan";
import {
  assessorSignature,
  buildAssessmentTemplateRequest,
  buildAssessors,
  buildCreateAssessmentPlanRequest,
  buildSubmitAssessmentPlanRequest,
  buildUpdateAssessmentPlanRequest,
  EMPTY_ASSESSMENT_DETAILS,
  hasAssessmentDetailsChanges,
  isAssessmentDetailsComplete,
  isDraftAssessmentPlan,
  lockedAssessmentCodes,
  toAssessmentDetailsForm,
  toAssessorRows,
  validateAssessors,
} from "./assessment-plan-wizard";

const plan: AssessmentPlan = {
  id: "ap1",
  name: "AP-1",
  status: "DRAFT",
  startDate: Date.UTC(2026, 1, 1),
  endDate: Date.UTC(2026, 2, 1),
  geographyDetails: { state: "BR", districts: ["PATNA"], blocks: ["PATNA_B1"] },
  metrics: { eligible: 0 },
};

const form = {
  name: "AP-1",
  districtCodes: ["PATNA"],
  blockCodes: ["PATNA_B1"],
  startDate: "2026-02-01",
  endDate: "2026-03-01",
};

const users: AssignableUser[] = [
  { uuid: "u8", name: "Ravi", emailId: "r@x", organizationId: "o1", roleCodes: ["ENUMERATOR"] },
  { uuid: "u9", name: "Asha", emailId: "a@x", organizationId: "o2", roleCodes: ["FIELD_POC"] },
];

const row = (key: string, values: Partial<AssignmentRow>): AssignmentRow => ({
  key,
  activityCode: "ASSESSMENT",
  startDate: "",
  endDate: "",
  poNumber: "",
  organizationId: "",
  roleCode: "",
  userUuid: "",
  isEmailSent: false,
  ...values,
});

describe("assessment plan status", () => {
  it("treats a plan with no status as a draft", () => {
    expect(isDraftAssessmentPlan({ id: "x" })).toBe(true);
    expect(isDraftAssessmentPlan({ id: "x", status: "draft" })).toBe(true);
    expect(isDraftAssessmentPlan({ id: "x", status: "ACTIVE" })).toBe(false);
  });

  it("locks the places of a submitted plan only", () => {
    expect(lockedAssessmentCodes(plan).size).toBe(0);
    expect([...lockedAssessmentCodes({ ...plan, status: "ACTIVE" })]).toEqual(["PATNA", "PATNA_B1"]);
  });
});

describe("assessment details form", () => {
  it("reads the stored plan into the form", () => {
    expect(toAssessmentDetailsForm(plan)).toEqual(form);
  });

  it("needs a name, places and dates in order", () => {
    expect(isAssessmentDetailsComplete(form)).toBe(true);
    expect(isAssessmentDetailsComplete({ ...form, name: "  " })).toBe(false);
    expect(isAssessmentDetailsComplete({ ...form, blockCodes: [] })).toBe(false);
    expect(isAssessmentDetailsComplete({ ...form, startDate: "2026-04-01" })).toBe(false);
    expect(isAssessmentDetailsComplete(EMPTY_ASSESSMENT_DETAILS)).toBe(false);
  });

  it("sees a change in the name or places, but not in surrounding spaces or order", () => {
    expect(hasAssessmentDetailsChanges(null, form)).toBe(true);
    expect(hasAssessmentDetailsChanges(plan, { ...form, name: " AP-1 " })).toBe(false);
    expect(hasAssessmentDetailsChanges(plan, { ...form, name: "AP-2" })).toBe(true);
    expect(hasAssessmentDetailsChanges(plan, { ...form, blockCodes: [] })).toBe(true);
  });
});

describe("assessment plan requests", () => {
  it("creates a draft in the project's state", () => {
    expect(buildCreateAssessmentPlanRequest({ ...form, name: " AP-1 " }, "p1", "BR", "in")).toEqual({
      plan: {
        tenantId: "in",
        projectId: "p1",
        name: "AP-1",
        startDate: expect.any(Number),
        endDate: expect.any(Number),
        geographyDetails: { state: "BR", districts: ["PATNA"], blocks: ["PATNA_B1"] },
      },
    });
  });

  it("updates the stored plan, keeping what the form doesn't hold", () => {
    const request = buildUpdateAssessmentPlanRequest(plan, { ...form, name: "AP-2" }, "BR");
    expect(request.plan).toEqual(expect.objectContaining({ id: "ap1", name: "AP-2", metrics: { eligible: 0 } }));
    expect(request.assessors).toBeUndefined();
  });

  it("activates a draft on submit, and leaves an active plan's status alone", () => {
    const assessors = [{ role: "ENUMERATOR", userId: "u8" }];
    expect(buildSubmitAssessmentPlanRequest(plan, assessors)).toEqual({
      plan: { ...plan, status: "ACTIVE" },
      assessors,
    });
    const active = { ...plan, status: "ACTIVE" };
    expect(buildSubmitAssessmentPlanRequest(active, assessors).plan).toBe(active);
  });

  it("asks for the template of the plan's places in the project's tree", () => {
    const request = buildAssessmentTemplateRequest(
      "p1",
      plan,
      {
        state: { code: "BR" },
        districts: [{ code: "PATNA", stateCode: "BR" }, { code: "GAYA", stateCode: "BR" }],
        blocks: [{ code: "PATNA_B1", districtCode: "PATNA" }],
      },
      (code) => `name:${code}`,
    );
    expect(request).toEqual({
      boundary_data: expect.objectContaining({ boundaryCode: "India" }),
      projectId: "p1",
      planId: "ap1",
      tenantId: "in",
    });
    const state = (request.boundary_data as { children: Array<{ children: Array<{ boundaryCode: string }> }> }).children[0];
    expect(state.children.map((district) => district.boundaryCode)).toEqual(["PATNA"]);
  });
});

describe("assessor rows", () => {
  it("reads the stored assessors, finding each one's organisation from the user", () => {
    const rows = toAssessorRows([{ role: "FIELD_POC", userId: "u9" }], users);
    expect(rows).toEqual([
      expect.objectContaining({ activityCode: "ASSESSMENT", organizationId: "o2", roleCode: "FIELD_POC", userUuid: "u9" }),
    ]);
    expect(rows[0].saved).toBeUndefined();
  });

  it("starts with one empty row when the plan has no assessors", () => {
    expect(toAssessorRows([], users)).toEqual([expect.objectContaining({ roleCode: "", userUuid: "" })]);
  });

  it("flags the missing fields of a started row and leaves an empty row alone", () => {
    const result = validateAssessors([row("a", { organizationId: "o1" }), row("b", {})]);
    expect(result.hasMissing).toBe(true);
    expect(result.errors).toEqual({ a: { roleCode: true, userUuid: true } });
  });

  it("flags a role given twice", () => {
    const result = validateAssessors([
      row("a", { organizationId: "o1", roleCode: "ENUMERATOR", userUuid: "u8" }),
      row("b", { organizationId: "o1", roleCode: "ENUMERATOR", userUuid: "u7" }),
    ]);
    expect(result).toEqual({
      errors: { a: { roleCode: true }, b: { roleCode: true } },
      hasMissing: false,
      hasDuplicateRole: true,
    });
  });

  it("sends the filled rows as role and user", () => {
    const rows = [
      row("a", { organizationId: "o1", roleCode: "ENUMERATOR", userUuid: "u8" }),
      row("b", {}),
      row("c", { organizationId: "o2", roleCode: "FIELD_POC", userUuid: "u9", removed: true }),
    ];
    expect(buildAssessors(rows)).toEqual([{ role: "ENUMERATOR", userId: "u8" }]);
    expect(assessorSignature(rows)).toBe(JSON.stringify([["o1", "ENUMERATOR", "u8"]]));
  });
});
