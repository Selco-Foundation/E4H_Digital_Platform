import { describe, expect, it } from "vitest";
import type { AssessmentFormSchema, AssessmentSubmission } from "../types/assessment-facility-details";
import {
  assessmentOutcome,
  buildAssessmentResponseSections,
  toAssessmentFacilityDetail,
} from "./assessment-facility-details";

const schemas: AssessmentFormSchema[] = [
  {
    formType: "PHONE_FORM",
    pages: [
      {
        page: "power",
        label: "PM_FORM_POWER",
        order: 2,
        properties: [
          {
            fieldName: "gridHours",
            label: "PM_FORM_GRID_HOURS",
            order: 2,
            enums: [{ code: "LT_4", name: "Less than 4 hours" }],
          },
          { fieldName: "visitDate", label: "PM_FORM_VISIT_DATE", order: 1, format: "date" },
          { fieldName: "skipped", label: "PM_FORM_SKIPPED", order: 3 },
        ],
      },
      {
        page: "contact",
        label: "PM_FORM_CONTACT",
        order: 1,
        properties: [
          { fieldName: "contactName", label: "PM_FORM_CONTACT_NAME", order: 1 },
          { fieldName: "loads", label: "PM_FORM_LOADS", order: 2, enums: [{ code: "FAN", name: "Fan" }] },
        ],
      },
      { page: "unanswered", label: "PM_FORM_UNANSWERED", order: 3, properties: [{ fieldName: "none" }] },
    ],
  },
  {
    formType: "FIELD_FORM",
    pages: [{ page: "site", label: "PM_FORM_SITE", properties: [{ fieldName: "roof", label: "PM_FORM_ROOF" }] }],
  },
];

describe("toAssessmentFacilityDetail", () => {
  it("maps the row and keeps the decision reason, empty when none was given", () => {
    expect(
      toAssessmentFacilityDetail({ planFacilityId: "pf1", facilityName: "PHC Arrah", remarks: "Grid is unreliable" }),
    ).toEqual({
      id: "pf1",
      name: "PHC Arrah",
      facilityType: "",
      district: "",
      block: "",
      remoteStatus: "NOT_INITIATED",
      onSiteStatus: "NOT_INITIATED",
      result: "",
      decisionReason: "Grid is unreliable",
    });
    expect(toAssessmentFacilityDetail({ planFacilityId: "pf1" }).decisionReason).toBe("");
  });
});

describe("assessmentOutcome", () => {
  it("reads a verdict as the result it points to, anything else as awaiting", () => {
    expect(assessmentOutcome("QUALIFIED")).toBe("ELIGIBLE");
    expect(assessmentOutcome("NOT_QUALIFIED")).toBe("NOT_ELIGIBLE");
    expect(assessmentOutcome("PENDING_NO_ANSWER")).toBe("AWAITING_RESULT");
    expect(assessmentOutcome("NOT_INITIATED")).toBe("AWAITING_RESULT");
  });
});

describe("buildAssessmentResponseSections", () => {
  it("lays out the newest submission of each phase by its form, in order, leaving out unanswered pages", () => {
    const submissions: AssessmentSubmission[] = [
      {
        assessmentPhase: "PHONE",
        formType: "PHONE_FORM",
        serverReceivedTime: 1,
        submissionData: { contactName: "Old answer" },
      },
      {
        assessmentPhase: "PHONE",
        formType: "PHONE_FORM",
        serverReceivedTime: 2,
        submissionData: {
          contactName: "Ravi",
          loads: ["FAN", "PUMP"],
          gridHours: "LT_4",
          visitDate: new Date(2026, 0, 5).getTime(),
          skipped: "",
        },
      },
      { assessmentPhase: "FIELD", formType: "FIELD_FORM", submissionData: { roof: 12 } },
    ];

    expect(buildAssessmentResponseSections(submissions, schemas)).toEqual({
      remoteSections: [
        {
          key: "contact",
          label: "PM_FORM_CONTACT",
          fields: [
            { label: "PM_FORM_CONTACT_NAME", value: "Ravi", translateValue: false },
            { label: "PM_FORM_LOADS", value: ["Fan", "PUMP"], translateValue: true },
          ],
        },
        {
          key: "power",
          label: "PM_FORM_POWER",
          fields: [
            { label: "PM_FORM_VISIT_DATE", value: "05 January 2026", translateValue: false },
            { label: "PM_FORM_GRID_HOURS", value: "Less than 4 hours", translateValue: true },
          ],
        },
      ],
      siteSections: [
        { key: "site", label: "PM_FORM_SITE", fields: [{ label: "PM_FORM_ROOF", value: "12", translateValue: false }] },
      ],
    });
  });

  it("shows nothing for a phase with no submission or no matching form", () => {
    expect(
      buildAssessmentResponseSections(
        [{ assessmentPhase: "PHONE", formType: "UNKNOWN_FORM", submissionData: { contactName: "Ravi" } }],
        schemas,
      ),
    ).toEqual({ remoteSections: [], siteSections: [] });
  });
});
