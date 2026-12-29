import { describe, expect, it } from "vitest";
import type { Incident } from "../types/incident-details";
import { assessedIssueProblem, assessedIssuePrompt, assessedIssueRule, currentAssessedIssue } from "./assessed-issue";
import type { TicketAction } from "./ticket-actions";

function makeIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    tenantId: "ka",
    incidentId: "KA-1",
    applicationStatus: "PENDINGFORASSIGNMENT",
    incidentType: "Battery",
    incidentSubType: "Burnt",
    reporterType: "HCR",
    ...overrides,
  };
}

const EDITABLE = { show: true, subTypeEditable: true };
const LOCKED = { show: true, typeLocked: "RMS Device", subTypeEditable: true };
const HIDDEN = { show: false, subTypeEditable: false };

describe("assessedIssueRule", () => {
  const tickets: Array<[string, Partial<Incident>, object]> = [
    ["a facility user's ticket", { reporterType: "HCR" }, EDITABLE],
    ["a ticket with no reporterType", { reporterType: undefined }, EDITABLE],
    ["a facility user's RMS Device ticket", { reporterType: "HCR", incidentType: "RMS Device" }, LOCKED],
    ["a CRM's RMS Device ticket", { reporterType: "CRM", incidentType: "RMS Device" }, LOCKED],
    ["a CRM's other ticket", { reporterType: "CRM" }, HIDDEN],
    ["an RMS auto-generated ticket", { reporterType: "RMS", incidentType: "RMS Device" }, HIDDEN],
  ];
  const actions: TicketAction[] = ["RESOLVE", "ASSIGN", "SPARE_PART_NEEDED", "OUT_OF_WARRANTY", "SUBMIT"];

  it.each(tickets)("on %s, for every action that takes one", (_name, overrides, expected) => {
    for (const action of actions) {
      expect(assessedIssueRule(makeIncident(overrides), action, "PENDINGRESOLUTION")).toEqual(expected);
    }
  });

  it.each<TicketAction>(["REJECT", "DECLINE", "CLOSE", "REOPEN", "SENDBACK", "MARK_OUT_OF_SCOPE"])("is hidden on %s", (action) => {
    expect(assessedIssueRule(makeIncident(), action, "PENDINGFORASSIGNMENT")).toEqual(HIDDEN);
  });

  it("is hidden on the Tech PoC's Resolve, but not on their Assign", () => {
    const incident = makeIncident({ incidentType: "RMS Device" });
    expect(assessedIssueRule(incident, "RESOLVE", "RMS_DEVICE_PENDING_TECH_POC")).toEqual(HIDDEN);
    expect(assessedIssueRule(incident, "ASSIGN", "RMS_DEVICE_PENDING_TECH_POC")).toEqual(LOCKED);
  });
});

describe("currentAssessedIssue", () => {
  it("is the stored assessed issue's type and sub-type", () => {
    const incident = makeIncident({
      additionalDetail: { assessedIssue: { type: "Inverter", subType: "NoDisplay", action: "ASSIGN", by: "u1", at: 1 } },
    });
    expect(currentAssessedIssue(incident)).toEqual({ type: "Inverter", subType: "NoDisplay" });
  });

  it("is nothing when none was set", () => {
    expect(currentAssessedIssue(makeIncident())).toBeUndefined();
    expect(currentAssessedIssue(makeIncident({ additionalDetail: { assessedIssue: {} } }))).toBeUndefined();
  });
});

describe("assessedIssueProblem", () => {
  it("asks for the sub-type when only a type is picked", () => {
    expect(assessedIssueProblem({ type: "Battery", subType: "" })).toEqual({
      key: "IM_ASSESSED_SUB_TYPE_REQUIRED",
      fallback: "Select the issue sub-type",
    });
  });

  it("accepts both picked, or both blank", () => {
    expect(assessedIssueProblem({ type: "Battery", subType: "Burnt" })).toBeUndefined();
    expect(assessedIssueProblem({ type: "", subType: "" })).toBeUndefined();
    expect(assessedIssueProblem(undefined)).toBeUndefined();
  });
});

describe("assessedIssuePrompt", () => {
  const vendor = "IM_ASSESSED_ISSUE_PROMPT_VENDOR";
  const crm = "IM_ASSESSED_ISSUE_PROMPT_CRM";

  it("asks the vendor on a vendor form, and the CRM otherwise", () => {
    expect(assessedIssuePrompt("SPARE_PART_NEEDED", "PENDINGRESOLUTION").key).toBe(vendor);
    expect(assessedIssuePrompt("OUT_OF_WARRANTY", "PENDINGRESOLUTION").key).toBe(vendor);
    expect(assessedIssuePrompt("SUBMIT", "PENDING_REVISION").key).toBe(vendor);
    expect(assessedIssuePrompt("RESOLVE", "PENDING_RESOLUTION_SENT_BACK").key).toBe(vendor);
    expect(assessedIssuePrompt("RESOLVE", "PENDINGFORASSIGNMENT").key).toBe(crm);
    expect(assessedIssuePrompt("ASSIGN", "PENDINGFORASSIGNMENT_THEFT").key).toBe(crm);
    expect(assessedIssuePrompt("ASSIGN", "RMS_DEVICE_PENDING_TECH_POC").key).toBe(crm);
  });
});
