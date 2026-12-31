import { describe, expect, it } from "vitest";
import type { Incident, WorkflowTimelineCheckpoint } from "../types/incident-details";
import { buildTicketTimeline, toTicketDetailFields, type TimelineEntry } from "./ticket-summary";

function makeIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    tenantId: "ka",
    incidentId: "KA-1",
    applicationStatus: "RESOLVED",
    incidentType: "Inverter",
    incidentSubType: "NotWorking",
    ...overrides,
  };
}

function step(overrides: Partial<WorkflowTimelineCheckpoint>): WorkflowTimelineCheckpoint {
  return { auditDetails: { lastModifiedEpoch: new Date(2026, 8, 30).getTime() }, ...overrides };
}

describe("toTicketDetailFields", () => {
  it("lists the Figma's six fields and the reported and assessed issue, with keys for the coded values", () => {
    const fields = toTicketDetailFields(
      makeIncident({
        incidentId: "KA-1/2",
        systemFunctional: "NON_FUNCTIONAL",
        boundaryCode: "FAC_1",
        district: "Bidar",
        block: "Aurad",
        comments: "",
        auditDetails: { createdTime: new Date(2026, 8, 30).getTime() },
      }),
    );
    const byLabel = Object.fromEntries(fields.map((field) => [field.label, field]));

    expect(fields.map((field) => field.label)).toEqual([
      "Ticket No.",
      "Application Status",
      "Filed Date",
      "State",
      "District",
      "Block",
      "Facility",
      "Component",
      "Reported",
      "Assessed",
      "Is the Solar System Working?",
      "Comments",
    ]);
    expect(byLabel["Ticket No."].value).toBe("KA-1");
    expect(byLabel["Application Status"].valueKey).toBe("CS_COMMON_RESOLVED");
    expect(byLabel["Filed Date"].value).toBe("30-09-2026");
    expect(byLabel["Component"].valueKey).toBe("SERVICEDEFS.INVERTER");
    expect(byLabel["Is the Solar System Working?"]).toMatchObject({ value: "No", valueKey: "NON_FUNCTIONAL" });
    expect(byLabel["Comments"].value).toBe("-");
  });

  it("names the facility's state, district, block and facility by their boundary keys", () => {
    const fields = toTicketDetailFields(makeIncident({ boundaryCode: "FAC_1", district: "Bidar", block: "Aurad" }), {
      states: [{ code: "KA", parentCode: "IN" }],
      districts: [{ code: "KA_BIDAR", parentCode: "KA" }],
      blocks: [{ code: "KA_AURAD", parentCode: "KA_BIDAR" }],
      facilities: [{ code: "FAC_1", parentCode: "KA_AURAD" }],
    });
    const keys = Object.fromEntries(fields.map((field) => [field.label, field.valueKey]));

    expect(keys).toMatchObject({
      State: "Boundary_KA",
      District: "Boundary_KA_BIDAR",
      Block: "Boundary_KA_AURAD",
      Facility: "Boundary_FAC_1",
    });
  });

  it("falls back to the stored district and block without the boundary tree", () => {
    const fields = toTicketDetailFields(makeIncident({ district: "Bidar", block: "Aurad" }));
    const values = Object.fromEntries(fields.map((field) => [field.label, field.value]));

    expect(values).toMatchObject({ State: "-", District: "Bidar", Block: "Aurad", Facility: "-" });
  });

  it("shows the reported issue and the current assessed issue, each part translated", () => {
    const fields = toTicketDetailFields(
      makeIncident({
        incidentType: "Battery",
        incidentSubType: "Burnt",
        additionalDetail: { assessedIssue: { type: "Inverter", subType: "NoDisplay", action: "RESOLVE", by: "u1", at: 1 } },
      }),
    );
    const byLabel = Object.fromEntries(fields.map((field) => [field.label, field]));

    expect(byLabel["Reported"]).toMatchObject({
      labelKey: "IM_REPORTED",
      value: "Battery / Burnt",
      valueParts: [
        { key: "SERVICEDEFS.BATTERY", fallback: "Battery" },
        { key: "SERVICEDEFS.BURNT", fallback: "Burnt" },
      ],
    });
    expect(byLabel["Assessed"]).toMatchObject({
      labelKey: "IM_ASSESSED",
      value: "Inverter / NoDisplay",
      valueParts: [
        { key: "SERVICEDEFS.INVERTER", fallback: "Inverter" },
        { key: "SERVICEDEFS.NODISPLAY", fallback: "NoDisplay" },
      ],
    });
  });

  it("shows - for the assessed issue when none was set", () => {
    const assessed = toTicketDetailFields(makeIncident()).find((field) => field.label === "Assessed");
    expect(assessed).toEqual({ labelKey: "IM_ASSESSED", label: "Assessed", value: "-" });
  });

  it("uses the created time when the filed date is empty (sent as 0)", () => {
    const fields = toTicketDetailFields(
      makeIncident({ filedDate: 0, auditDetails: { createdTime: new Date(2026, 11, 4).getTime() } }),
    );
    expect(fields.find((field) => field.label === "Filed Date")?.value).toBe("04-12-2026");
  });

  it("prefers the filed date over the created time", () => {
    const fields = toTicketDetailFields(
      makeIncident({ filedDate: new Date(2026, 0, 2).getTime(), auditDetails: { createdTime: 1 } }),
    );
    expect(fields.find((field) => field.label === "Filed Date")?.value).toBe("02-01-2026");
  });
});

describe("buildTicketTimeline", () => {
  describe("assessed issue", () => {
    const at = (day: number, seconds = 0) => new Date(2026, 9, day, 10, 0, seconds).getTime();
    const assessedField = (entry: TimelineEntry) =>
      entry.fields.find((field) => field.labelKey === "IM_ASSESSED_ISSUE");

    it("attaches each change to its step by action and time, not by position", () => {
      const timeline = buildTicketTimeline(
        [
          step({ performedAction: "RESOLVE", status: "RESOLVED", auditDetails: { lastModifiedEpoch: at(5, 2) } }),
          step({ performedAction: "ASSIGN", status: "PENDINGRESOLUTION", auditDetails: { lastModifiedEpoch: at(3) } }),
          step({ performedAction: "SENDBACK", status: "PENDINGFORASSIGNMENT", auditDetails: { lastModifiedEpoch: at(2) } }),
          step({ performedAction: "ASSIGN", status: "PENDINGRESOLUTION", auditDetails: { lastModifiedEpoch: at(1, 1) } }),
          step({ performedAction: "APPLY", status: "PENDINGFORASSIGNMENT", auditDetails: { lastModifiedEpoch: at(1) } }),
        ],
        makeIncident({
          additionalDetail: {
            assessedIssueHistory: [
              { type: "Battery", subType: "Burnt", action: "ASSIGN", by: "crm", at: at(1) },
              { type: "Inverter", subType: "NoDisplay", action: "RESOLVE", by: "vendor", at: at(5), previous: { type: "Battery", subType: "Burnt" } },
            ],
          },
        }),
      );
      const byAction = (action: string) => timeline.filter((entry) => entry.id.endsWith(`-${action}`));

      expect(assessedField(byAction("RESOLVE")[0])).toEqual({
        labelKey: "IM_ASSESSED_ISSUE",
        label: "Assessed issue",
        value: "Inverter / NoDisplay",
        valueParts: [
          { key: "SERVICEDEFS.INVERTER", fallback: "Inverter" },
          { key: "SERVICEDEFS.NODISPLAY", fallback: "NoDisplay" },
        ],
      });
      // The older Assign changed it, the later one didn't.
      const [laterAssign, olderAssign] = byAction("ASSIGN");
      expect(assessedField(olderAssign)?.value).toBe("Battery / Burnt");
      expect(assessedField(laterAssign)).toBeUndefined();
      expect(assessedField(byAction("SENDBACK")[0])).toBeUndefined();
    });

    it("adds nothing when the ticket has no assessed issue history", () => {
      const timeline = buildTicketTimeline([step({ performedAction: "RESOLVE", status: "RESOLVED" })], makeIncident());
      expect(assessedField(timeline[0])).toBeUndefined();
    });
  });

  it("moves the create step's comments and files to a Ticket Filed step at the bottom", () => {
    const timeline = buildTicketTimeline(
      [
        step({ performedAction: "RESOLVE", status: "RESOLVED", assigner: { name: "Selco", mobileNumber: "944" }, wfComment: ["Issue resolved"] }),
        step({
          performedAction: "APPLY",
          status: "PENDINGFORASSIGNMENT",
          wfComment: ["Panel broken"],
          thumbnailsToShow: { fullImage: ["https://files/a/panel.png"] },
        }),
      ],
      makeIncident(),
    );

    expect(timeline.map((entry) => entry.titleKey)).toEqual([
      "CS_COMMON_RESOLVED",
      "CS_COMMON_PENDINGFORASSIGNMENT",
      "CS_COMMON_PENDINGRESOLUTIONNEW",
    ]);
    expect(timeline[0]).toMatchObject({ updatedBy: "Selco", contact: "944", comments: ["Issue resolved"], date: "30-09-2026" });
    expect(timeline[1]).toMatchObject({ comments: [], documents: [] });
    expect(timeline[2]).toMatchObject({
      title: "Ticket Filed",
      comments: ["Panel broken"],
      documents: [{ url: "https://files/a/panel.png", name: "panel.png", kind: "image" }],
    });
  });

  it("pairs each reopen with its reason, newest first", () => {
    const timeline = buildTicketTimeline(
      [
        step({ performedAction: "REOPEN", status: "PENDINGFORASSIGNMENT" }),
        step({ performedAction: "RESOLVE", status: "RESOLVED" }),
        step({ performedAction: "REOPEN", status: "PENDINGFORASSIGNMENT" }),
      ],
      makeIncident({ additionalDetail: { reopenreason: ["First reason", "Second reason"] } }),
    );

    expect(timeline[0].fields).toEqual([{ labelKey: "WF_REOPEN_REASON", label: "Reopen reason", value: "Second reason" }]);
    expect(timeline[2].fields[0].value).toBe("First reason");
  });

  it("shows the other actions' reasons and answers", () => {
    const timeline = buildTicketTimeline(
      [
        step({ performedAction: "SENDBACK" }),
        step({ performedAction: "ON_HOLD" }),
        step({ performedAction: "SPARE_PART_NEEDED" }),
        step({ performedAction: "MARK_OUT_OF_SCOPE" }),
      ],
      makeIncident({
        additionalDetail: {
          sendBackReason: [{ reason: "WRONG_INFO", subReason: "PHOTO" }],
          onHoldReason: [{ reason: "AWAITING_PART" }],
          spcResponses: [{ spcRootAnalysis: "Burnt fuse", spcSparePartToBeReplaced: "Fuse" }],
          outOfScopeReason: ["NOT_OUR_SYSTEM"],
        },
      }),
    );

    expect(timeline[0].fields[0].value).toBe("WRONG_INFO - PHOTO");
    expect(timeline[1].fields[0]).toMatchObject({ value: "AWAITING_PART", valueKey: "AWAITING_PART" });
    expect(timeline[2].fields.map((field) => field.value)).toEqual(["Burnt fuse", "Fuse"]);
    expect(timeline[3].fields[0].valueKey).toBe("NOT_OUR_SYSTEM");
  });

  it("keeps the rating step and drops the close it replaced", () => {
    const timeline = buildTicketTimeline(
      [
        step({ performedAction: "RATE", status: "CLOSEDAFTERRESOLUTION", rating: 4 }),
        step({ performedAction: "CLOSE", status: "CLOSEDAFTERRESOLUTION" }),
      ],
      makeIncident(),
    );

    expect(timeline).toHaveLength(1);
    expect(timeline[0].fields).toEqual([{ labelKey: "CS_COMPLAINT_RATING", label: "Rating", value: "4 / 5" }]);
  });

  describe("vendor answers", () => {
    const at = (day: number, seconds = 0) => new Date(2026, 10, day, 10, 0, seconds).getTime();
    const on = (performedAction: string, day: number, seconds = 1) =>
      step({ performedAction, status: performedAction, auditDetails: { lastModifiedEpoch: at(day, seconds) } });
    const values = (entry: TimelineEntry) => entry.fields.map((field) => [field.label, field.value]);

    it("shows the vendor's Resolve answers, and the CRM's Resolved By on its own Resolve", () => {
      const timeline = buildTicketTimeline(
        [on("RESOLVE", 4), on("RESOLVE", 2)],
        makeIncident({
          additionalDetail: {
            resolveResponses: [
              { action: "RESOLVE", by: "crm", at: at(2), resolvedBy: "RESOLVED_BY_SELCO_CRM" },
              { action: "RESOLVE", by: "vendor", at: at(4), issueObserved: "Panel cable burnt", resolutionProvided: "Replaced the cable" },
            ],
          },
        }),
      );

      expect(values(timeline[0])).toEqual([
        ["Issue observed", "Panel cable burnt"],
        ["Resolution provided", "Replaced the cable"],
      ]);
      expect(timeline[1].fields).toEqual([
        { labelKey: "IM_RESOLVED_BY", label: "Resolved By", value: "RESOLVED_BY_SELCO_CRM", valueKey: "RESOLVED_BY_SELCO_CRM" },
      ]);
    });

    it("shows a Spare-Part Change and an Out of Warranty in the new keys, with the costs and their total", () => {
      const timeline = buildTicketTimeline(
        [on("OUT_OF_WARRANTY", 3), on("SPARE_PART_NEEDED", 2)],
        makeIncident({
          additionalDetail: {
            spcResponses: [{ action: "SPARE_PART_NEEDED", by: "v1", at: at(2), issueObserved: "Charge controller burnt", sparePartToReplace: "Charge controller" }],
            oowResponses: [
              { action: "OUT_OF_WARRANTY", by: "v1", at: at(3), issueObserved: "Cells swollen", fixRequired: "Replace the battery bank", componentCost: 12000, transportCost: 800 },
            ],
          },
        }),
      );

      expect(values(timeline[0])).toEqual([
        ["Issue observed", "Cells swollen"],
        ["Fix required", "Replace the battery bank"],
        ["Component cost (₹)", "12,000"],
        ["Transport cost (₹)", "800"],
        ["Total cost (₹)", "12,800"],
      ]);
      expect(values(timeline[1])).toEqual([
        ["Issue observed", "Charge controller burnt"],
        ["Spare part to replace", "Charge controller"],
      ]);
    });

    it("shows Out of Warranty after a spare part with the spare part answers carried over, its costs and its comment", () => {
      const timeline = buildTicketTimeline(
        [{ ...on("OOW_SPARE_PART", 5), wfComment: ["Needs approval"] }, on("SPARE_PART_NEEDED", 4), on("SPARE_PART_NEEDED", 1)],
        makeIncident({
          additionalDetail: {
            spcResponses: [
              { action: "SPARE_PART_NEEDED", by: "v1", at: at(1), issueObserved: "Old issue here", sparePartToReplace: "Fuse" },
              { action: "SPARE_PART_NEEDED", by: "v1", at: at(4), issueObserved: "Charge controller burnt", sparePartToReplace: "Charge controller" },
            ],
            oowResponses: [{ action: "OOW_SPARE_PART", by: "v1", at: at(5), componentCost: 3000, transportCost: 500 }],
          },
        }),
      );

      expect(values(timeline[0])).toEqual([
        ["Issue observed", "Charge controller burnt"],
        ["Spare part to replace", "Charge controller"],
        ["Component cost (₹)", "3,000"],
        ["Transport cost (₹)", "500"],
        ["Total cost (₹)", "3,500"],
      ]);
      expect(timeline[0].comments).toEqual(["Needs approval"]);
    });

    it("still shows old tickets' answers in micro-ui's keys and labels, beside newer ones", () => {
      const timeline = buildTicketTimeline(
        [on("SUBMIT", 6), on("OUT_OF_WARRANTY", 3), on("SPARE_PART_NEEDED", 2)],
        makeIncident({
          additionalDetail: {
            spcResponses: [{ spcRootAnalysis: "Burnt fuse", spcSparePartToBeReplaced: "Fuse" }],
            oowResponses: [
              {
                oowIssue: "Burnt cells",
                oowRootCause: "Surge",
                oowRecommendedSolution: "Replace",
                oowTimeToResolve: "2 days",
                oowTotalCostOfSolution: 5000,
              },
              { action: "SUBMIT", by: "v1", at: at(6), issueObserved: "Cells swollen", fixRequired: "Replace the battery bank", componentCost: 9000, transportCost: 1000 },
            ],
          },
        }),
      );

      expect(values(timeline[0])).toEqual([
        ["Issue observed", "Cells swollen"],
        ["Fix required", "Replace the battery bank"],
        ["Component cost (₹)", "9,000"],
        ["Transport cost (₹)", "1,000"],
        ["Total cost (₹)", "10,000"],
      ]);
      expect(values(timeline[1])).toEqual([
        ["Issue observed", "Burnt cells"],
        ["Root cause", "Surge"],
        ["Recommended solution", "Replace"],
        ["Time to resolve", "2 days"],
        ["Total cost of solution", "5000"],
      ]);
      expect(timeline[1].fields[0].labelKey).toBe("OOW_ACTION_ISSUE_OBSERVATION");
      expect(values(timeline[2])).toEqual([
        ["Root cause analysis", "Burnt fuse"],
        ["Spare part to be replaced", "Fuse"],
      ]);
    });
  });

  it("lists videos as documents", () => {
    const [entry] = buildTicketTimeline(
      [step({ performedAction: "RESOLVE", thumbnailsToShow: { videos: [{ original: "https://files/v/clip.mp4" }] } })],
      makeIncident(),
    );
    expect(entry.documents).toEqual([{ url: "https://files/v/clip.mp4", name: "clip.mp4", kind: "video" }]);
  });
});

describe("buildTicketTimeline for the Tech PoC", () => {
  it("shows a decline's comment once, as the decline reason", () => {
    const [entry] = buildTicketTimeline(
      [step({ performedAction: "DECLINE", status: "RMS_DEVICE_REJECTED", wfComment: ["Not a device fault"] })],
      makeIncident({ incidentType: "RMS Device", applicationStatus: "RMS_DEVICE_REJECTED" }),
    );
    expect(entry.titleKey).toBe("CS_COMMON_RMS_DEVICE_REJECTED");
    expect(entry.fields).toEqual([{ labelKey: "WF_DECLINE_REASON_TECH_POC", label: "Decline reason", value: "Not a device fault" }]);
    expect(entry.comments).toEqual([]);
  });
});

describe("buildTicketTimeline for reviewer actions", () => {
  it("shows a send-back's comment once, as its reason", () => {
    const [outOfScope, outOfWarranty] = buildTicketTimeline(
      [
        step({ performedAction: "OOS_SEND_BACK", status: "PENDING_RESOLUTION_SENT_BACK", wfComment: ["Not out of scope"] }),
        step({ performedAction: "OOW_SEND_BACK", status: "PENDING_RESOLUTION_SENT_BACK", wfComment: ["Still in warranty"] }),
      ],
      makeIncident(),
    );

    expect(outOfScope.fields).toEqual([{ labelKey: "WF_SENDBACK_REASON", label: "Send back reason", value: "Not out of scope" }]);
    expect(outOfScope.comments).toEqual([]);
    expect(outOfWarranty.fields[0].value).toBe("Still in warranty");
  });

  it("shows each updated quotation's costs on its own step, marking the newest as current", () => {
    const first = new Date(2026, 11, 1).getTime();
    const second = new Date(2026, 11, 5).getTime();
    const timeline = buildTicketTimeline(
      [
        step({ performedAction: "SUBMIT_UPDATED_QUOTATION", status: "PENDING_SPOC_QUOTATION_REVIEW_ROUND_2", auditDetails: { lastModifiedEpoch: second + 50 } }),
        step({ performedAction: "REQUEST_UPDATED_QUOTATION", status: "PENDING_UPDATED_QUOTATION_ROUND_2", auditDetails: { lastModifiedEpoch: first + 9_000 } }),
        step({ performedAction: "SUBMIT_UPDATED_QUOTATION", status: "PENDING_SPOC_QUOTATION_REVIEW", auditDetails: { lastModifiedEpoch: first + 50 } }),
      ],
      makeIncident({
        additionalDetail: {
          quotationRevisions: [
            { action: "SUBMIT_UPDATED_QUOTATION", at: first, componentCost: 1000, transportCost: 200 },
            { action: "SUBMIT_UPDATED_QUOTATION", at: second, componentCost: 1100, transportCost: 250 },
          ],
        },
      }),
    );

    expect(timeline[0].fields).toEqual([
      { labelKey: "IM_COMPONENT_COST", label: "Component cost (₹)", value: "1,100" },
      { labelKey: "IM_TRANSPORT_COST", label: "Transport cost (₹)", value: "250" },
      { labelKey: "IM_TOTAL_COST", label: "Total cost (₹)", value: "1,350" },
      { labelKey: "IM_QUOTATION", label: "Quotation", value: "Current", valueKey: "IM_QUOTATION_CURRENT" },
    ]);
    expect(timeline[1].fields).toEqual([]);
    expect(timeline[2].fields.map((field) => field.value)).toEqual(["1,000", "200", "1,200"]);
  });
});
