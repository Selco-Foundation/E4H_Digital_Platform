import { describe, expect, it } from "vitest";
import { reportDocuments, toActivitySummary, toAuditTrail } from "./activity-report";
import { assessmentOutcome, assessmentSections } from "./assessment";

describe("toActivitySummary", () => {
  it("shows the value typed in for a custom design", () => {
    const summary = toActivitySummary({
      additionalDetails: { solarSolutionDesignType: "Custom", customSolarSolutionDesignType: "Roof mix" },
    });
    expect(summary.designType).toBe("Roof mix");
  });
});

describe("toAuditTrail", () => {
  it("groups a step's reasons by asset type, from its last transaction", () => {
    const [step] = toAuditTrail(
      [{ id: "p1", state: { state: "rejected" }, auditDetails: { lastModifiedTime: new Date(2026, 1, 3).getTime() } }],
      [
        { processInstanceId: "p1", comments: [{ assetType: "panel", commentMessage: "old" }] },
        {
          processInstanceId: "p1",
          comments: [
            { assetType: "panel", commentMessage: JSON.stringify({ reason: "Blurry", comment: "Retake" }) },
            { assetType: "panel", commentMessage: "Plain text" },
          ],
        },
      ],
    );
    expect(step).toEqual({
      id: "p1",
      status: "REJECTED",
      date: "03/02/2026",
      reasons: [{ assetType: "PANEL", items: [{ reason: "Blurry", comment: "Retake" }, { reason: "Plain text" }] }],
    });
  });
});

describe("reportDocuments", () => {
  const documents = [
    { documentType: "PANEL-IMAGE", fileStoreId: "f1" },
    { documentType: "BATTERY-VIDEO", fileStoreId: "f2" },
    { documentType: "INSTALLATION_REPORT_BOM", fileStoreId: "f3" },
    { documentType: "INSTALLATION_REPORT", fileStoreId: "f4" },
  ];

  it("sorts the latest step's documents by what they are", () => {
    expect(reportDocuments([{ action: "SUBMIT_REPORT_B", documents }, { action: "APPROVE" }])).toEqual([
      { fileStoreId: "f1", kind: "image", assetType: "PANEL" },
      { fileStoreId: "f2", kind: "video", assetType: "BATTERY" },
      { fileStoreId: "f3", kind: "completionReport" },
      { fileStoreId: "f4", kind: "supporting" },
    ]);
  });

  it("has no completion report in Report A, and nothing on other steps", () => {
    expect(reportDocuments([{ action: "SUBMIT_REPORT_A", documents }]).map((entry) => entry.kind)).toEqual([
      "image",
      "video",
    ]);
    expect(reportDocuments([{ action: "ASSIGN", documents }])).toEqual([]);
  });
});

describe("assessmentSections", () => {
  const schemas = [
    {
      formType: "PHONE_FORM",
      pages: [
        { page: "2", label: "PAGE_TWO", order: 2, properties: [{ fieldName: "skipped", label: "SKIPPED" }] },
        {
          page: "1",
          label: "PAGE_ONE",
          order: 1,
          properties: [
            { fieldName: "opens", label: "OPENS", order: 2 },
            { fieldName: "roof", label: "ROOF", order: 1, enums: [{ code: "RCC", name: "ROOF_RCC" }] },
          ],
        },
      ],
    },
  ];
  const submission = (serverReceivedTime: number, roof: string) => ({
    assessmentPhase: "PHONE" as const,
    formType: "PHONE_FORM",
    serverReceivedTime,
    submissionData: { roof, opens: "19:02" },
  });

  it("shows the latest answers in the form's order, without the pages it skipped", () => {
    const { phone, site } = assessmentSections({ submissions: [submission(2, "RCC"), submission(1, "TIN")] }, schemas);
    expect(phone).toEqual([
      {
        key: "1",
        label: "PAGE_ONE",
        answers: [
          { label: "ROOF", values: ["ROOF_RCC"], isOption: true },
          { label: "OPENS", values: ["19:02"], isOption: false },
        ],
      },
    ]);
    expect(site).toEqual([]);
  });
});

describe("assessmentOutcome", () => {
  it.each([
    ["QUALIFIED", "ELIGIBLE"],
    ["NOT_QUALIFIED", "NOT_ELIGIBLE"],
    [undefined, "AWAITING_RESULT"],
  ])("reads %s as %s", (status, outcome) => {
    expect(assessmentOutcome(status)).toBe(outcome);
  });
});
