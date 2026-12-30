import { describe, expect, it } from "vitest";
import {
  buildAmcVisitReportSections,
  formatAmcResponseValue,
  installationFormFileStoreId,
  toAmcVisitAuditTrail,
  toAmcVisitDetail,
  toAmcVisitView,
  visitAmcNumber,
} from "./amc-visit-details";

describe("visitAmcNumber", () => {
  it("is the visit's number over the AMC's visits", () => {
    expect(visitAmcNumber({ id: "v1", visitNumber: 2, amcConfiguration: { durationMonths: 60, visitFrequencyMonths: 12 } })).toBe(
      "2/5",
    );
  });

  it("is a dash while a number is missing", () => {
    expect(visitAmcNumber({ id: "v1", visitNumber: 2, amcConfiguration: { durationMonths: 60 } })).toBe("-");
    expect(visitAmcNumber({ id: "v1", amcConfiguration: { durationMonths: 60, visitFrequencyMonths: 12 } })).toBe("-");
  });
});

describe("toAmcVisitDetail", () => {
  it("reads the facility, its places stored either way, the status and the summary's numbers", () => {
    expect(
      toAmcVisitDetail(
        {
          id: "v1",
          status: "APPROVED",
          visitNumber: 1,
          amcConfiguration: { durationMonths: 36, visitFrequencyMonths: 6 },
          facility: {
            id: "f1",
            facility_name: "PHC Hosur",
            facility_type: "PHC",
            additionalDetails: { boundary: { state: { code: "KA" }, district: "KA_BLR", block: { code: "KA_BLR_ANK" } } },
          },
        },
        { amcNumber: "4", completedAmcNumbers: [1, 2], lapsedAmcNumbers: [] },
      ),
    ).toEqual({
      id: "v1",
      facilityName: "PHC Hosur",
      facilityType: "PHC",
      state: "KA",
      district: "KA_BLR",
      block: "KA_BLR_ANK",
      status: "APPROVED",
      amcNumber: "1/6",
      completedAmcNumbers: "1, 2",
      lapsedAmcNumbers: "-",
    });
  });

  it("falls back to the summary's AMC number, then dashes", () => {
    expect(toAmcVisitDetail({ id: "v1" }, { amcNumber: "3" }).amcNumber).toBe("3");
    expect(toAmcVisitDetail({ id: "v1" }, undefined)).toMatchObject({
      facilityName: "-",
      facilityType: "-",
      state: "",
      amcNumber: "-",
      completedAmcNumbers: "-",
    });
  });
});

describe("toAmcVisitAuditTrail", () => {
  it("lists each step's status and date, with the reasons from its comment", () => {
    const time = new Date(2026, 11, 5).getTime();

    expect(
      toAmcVisitAuditTrail([
        {
          id: "p2",
          state: { state: "REJECTED" },
          comment: JSON.stringify([{ reason: "Blurry photo", comment: "Retake" }]),
          auditDetails: { lastModifiedTime: time },
        },
        { id: "p1", state: { state: "SCHEDULED" }, comment: "not json", auditDetails: { lastModifiedTime: time } },
      ]),
    ).toEqual([
      { id: "p2", status: "REJECTED", date: "05/12/2026", reasons: [{ reason: "Blurry photo", comment: "Retake" }] },
      { id: "p1", status: "SCHEDULED", date: "05/12/2026", reasons: [] },
    ]);
  });
});

describe("installationFormFileStoreId", () => {
  const form = (fileStoreId: string, action: string, time: number) => ({
    action,
    auditDetails: { lastModifiedTime: time },
    documents: [{ documentType: "amc_installation_form", fileStoreId }, { documentType: "OTHER", fileStoreId: "x" }],
  });

  it("prefers the newest form sent with the visit report", () => {
    expect(
      installationFormFileStoreId([form("old", "SUBMIT_VISIT_REPORT", 1), form("new", "SUBMIT_VISIT_REPORT", 3), form("later", "APPROVE", 5)]),
    ).toBe("new");
  });

  it("takes the newest form of any step when none was sent with the report, and nothing when there is none", () => {
    expect(installationFormFileStoreId([form("a", "APPROVE", 1), form("b", "RESUBMIT", 2)])).toBe("b");
    expect(installationFormFileStoreId([{ action: "APPROVE", documents: [] }])).toBeUndefined();
  });
});

describe("toAmcVisitView", () => {
  it("gathers the facts, history, answers, photo ids and the installation form", () => {
    const view = toAmcVisitView(
      {
        id: "v1",
        visitReport: { responses: { a: "YES" }, documents: [{ fileStoreId: "img1" }, { fileStoreId: null }] },
        processInstances: [
          { id: "p1", action: "SUBMIT_VISIT_REPORT", documents: [{ documentType: "AMC_INSTALLATION_FORM", fileStoreId: "pdf1" }] },
        ],
      },
      undefined,
    );

    expect(view).toMatchObject({
      responses: { a: "YES" },
      imageFileStoreIds: ["img1"],
      reportFileStoreId: "pdf1",
      auditTrail: [{ id: "p1" }],
    });
  });

  it("has no answers when no report was submitted", () => {
    expect(toAmcVisitView({ id: "v1" }, undefined)).toMatchObject({ responses: null, imageFileStoreIds: [] });
  });
});

describe("formatAmcResponseValue", () => {
  it("shows yes/no words, dd/mm/yyyy dates, lists and plain values, and nothing for an unfinished answer", () => {
    expect(formatAmcResponseValue(true)).toBe("Yes");
    expect(formatAmcResponseValue("NO")).toBe("No");
    expect(formatAmcResponseValue("NOT_COMPLETED")).toBe("");
    expect(formatAmcResponseValue(undefined)).toBe("");
    expect(formatAmcResponseValue(new Date(2026, 0, 5, 12).toISOString())).toBe("05/01/2026");
    expect(formatAmcResponseValue(["A", "B"])).toBe("A, B");
    expect(formatAmcResponseValue(42)).toBe("42");
  });
});

describe("buildAmcVisitReportSections", () => {
  it("lays the answers out by the form: its own fields, then each section and the ones nested in it", () => {
    expect(
      buildAmcVisitReportSections(
        { panelsClean: true, inverterOk: "NO", notes: "Fine" },
        {
          properties: [{ field: "notes", label: "Notes" }],
          children: [
            {
              sectionName: "AMC_PANELS",
              properties: [{ field: "panelsClean", label: "Panels cleaned" }],
              children: [{ sectionName: "AMC_INVERTER", properties: [{ field: "inverterOk", label: "Inverter working" }] }],
            },
            { sectionName: "AMC_EMPTY", properties: [] },
          ],
        },
      ),
    ).toEqual([
      { items: [{ label: "Notes", value: "Fine" }] },
      { titleKey: "AMC_PANELS", items: [{ label: "Panels cleaned", value: "Yes" }] },
      { titleKey: "AMC_INVERTER", items: [{ label: "Inverter working", value: "No" }] },
    ]);
  });

  it("is empty without a form", () => {
    expect(buildAmcVisitReportSections({ a: 1 }, undefined)).toEqual([]);
  });
});
