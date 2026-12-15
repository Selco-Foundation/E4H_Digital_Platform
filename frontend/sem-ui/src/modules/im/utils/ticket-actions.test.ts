import { describe, expect, it } from "vitest";
import type { Incident } from "../types/incident-details";
import {
  type ActionValues,
  actionErrorMessage,
  buildActionRequest,
  commentRule,
  getActionForm,
  isAlreadyActioned,
  listTicketActions,
  previousOutOfWarrantyAnswers,
  resolveAssignee,
  validateAction,
} from "./ticket-actions";

function makeIncident(overrides: Partial<Incident> = {}): Incident {
  return {
    tenantId: "ka",
    incidentId: "KA-1",
    applicationStatus: "PENDINGFORASSIGNMENT",
    incidentType: "Battery",
    incidentSubType: "Burnt",
    ...overrides,
  };
}

function values(overrides: Partial<ActionValues> = {}): ActionValues {
  return {
    comments: "",
    documentCount: 0,
    videoCount: 0,
    oow: { oowIssue: "", oowRootCause: "", oowRecommendedSolution: "", oowTimeToResolve: "", oowTotalCostOfSolution: "" },
    spc: { spcRootAnalysis: "", spcSparePartToBeReplaced: "" },
    ...overrides,
  };
}

const reason = (code: string, wantsComment = false) => ({ code, label: `${code} text`, wantsComment });

describe("listTicketActions", () => {
  it("lists the workflow's actions this user's roles can take", () => {
    const next = [
      { action: "ASSIGN", roles: ["COMPLAINT_ASSESSOR"] },
      { action: "REJECT", roles: ["COMPLAINT_ASSESSOR"] },
      { action: "RESOLVE", roles: ["VENDOR"] },
      { action: "COMMENT" },
    ];
    expect(listTicketActions(next, makeIncident(), ["COMPLAINT_ASSESSOR"])).toEqual(["ASSIGN", "REJECT"]);
  });

  it("offers nothing on a ticket closed after resolution", () => {
    expect(listTicketActions([{ action: "REOPEN" }], makeIncident({ applicationStatus: "CLOSEDAFTERRESOLUTION" }), [])).toEqual([]);
  });

  it("only offers REOPEN_RMS on a rejected or resolved RMS Device ticket, and hides it otherwise", () => {
    const next = [{ action: "REOPEN" }, { action: "REOPEN_RMS" }, { action: "CLOSE" }];
    expect(listTicketActions(next, makeIncident({ incidentType: "RMS Device", applicationStatus: "RESOLVED" }), [])).toEqual([
      "REOPEN_RMS",
    ]);
    expect(listTicketActions(next, makeIncident({ applicationStatus: "RESOLVED" }), [])).toEqual(["REOPEN", "CLOSE"]);
  });

  it("offers SEM 4.0's new actions", () => {
    const actions = [
      "OOS_SEND_BACK",
      "OOW_SEND_BACK",
      "ASSIGN_NEW_VENDOR",
      "OOW_SPARE_PART",
      "REQUEST_UPDATED_QUOTATION",
      "SUBMIT_UPDATED_QUOTATION",
      "DECLINE",
    ];
    expect(listTicketActions(actions.map((action) => ({ action })), makeIncident(), [])).toEqual(actions);
  });
});

describe("getActionForm", () => {
  it("asks for an assignee on Assign, but not when an RMS ticket goes to the tech POC", () => {
    expect(getActionForm("ASSIGN").pickAssignee).toBe(true);
    expect(getActionForm("ASSIGN", "PENDINGFORASSIGNMENT_RMS_DEVICE").pickAssignee).toBe(false);
  });

  it("uses the out of scope reject reasons on an out of scope ticket", () => {
    expect(getActionForm("REJECT").reason?.list).toBe("reject");
    expect(getActionForm("REJECT", "OUT_OF_SCOPE").reason?.list).toBe("rejectOutOfScope");
  });

  it("sets each action's files", () => {
    expect(getActionForm("OUT_OF_WARRANTY").documents).toMatchObject({ required: true, accept: ".pdf" });
    expect(getActionForm("SPARE_PART_NEEDED").documents).toMatchObject({ min: 2, max: 5, accept: ".jpg,.jpeg,.png" });
    expect(getActionForm("RESOLVE", "RMS_DEVICE_PENDING_TECH_POC").documents.required).toBe(false);
    expect(getActionForm("REOPEN").documents.required).toBe(false);
    expect(getActionForm("STATUS_UPDATE").documents.max).toBe(5);
  });

  it("takes up to 5 files and 2 videos by default, and fewer where an action has its own rule", () => {
    expect(getActionForm("REOPEN").documents).toMatchObject({ max: 5, videoMax: 2, accept: ".pdf,.jpg,.jpeg,.png" });
    expect(getActionForm("DECLINE").documents).toMatchObject({ max: 5, videoMax: 2 });
    expect(getActionForm("RESOLVE").documents).toMatchObject({ max: 5, videoMax: 2 });
    expect(getActionForm("OUT_OF_WARRANTY").documents).toMatchObject({ max: 5, videoMax: 0 });
    expect(getActionForm("SPARE_PART_NEEDED").documents).toMatchObject({ max: 5, videoMax: 0 });
    expect(getActionForm("REJECT", "OUT_OF_SCOPE").documents).toMatchObject({ max: 3, videoMax: 1 });
  });

  it("gives the CRM's Resolve its own form: Resolved By, proof of resolution, a 500-character comment and a Resolve button", () => {
    const crm = getActionForm("RESOLVE", "PENDINGFORASSIGNMENT");
    expect(crm.reason?.list).toBe("resolvedBy");
    expect(crm.documents).toMatchObject({ required: true, min: 1, max: 5, videoMax: 2, accept: ".pdf,.jpg,.jpeg,.png" });
    expect(crm.commentMax).toBe(500);
    expect(crm.submitLabel.fallback).toBe("Resolve");

    const vendor = getActionForm("RESOLVE");
    expect(vendor.reason).toBeUndefined();
    expect(vendor.commentMax).toBeUndefined();
    expect(vendor.submitLabel.fallback).toBe("Submit");
  });
});

describe("commentRule", () => {
  it("makes Reopen's comment required, as in the Figma", () => {
    expect(commentRule(getActionForm("REOPEN"), reason("CS_REOPEN_OPTION_ONE"))).toEqual({ show: true, required: true });
    expect(commentRule(getActionForm("REOPEN_RMS"))).toEqual({ show: true, required: true });
  });

  it("shows send back's comment only for a reason that asks for one, and then requires it", () => {
    const form = getActionForm("SENDBACK");
    expect(commentRule(form, reason("WRONG_INFO"))).toEqual({ show: false, required: false });
    expect(commentRule(form, reason("OTHER", true))).toEqual({ show: true, required: true });
  });

  it("requires a comment for resolve and for on hold's Other", () => {
    expect(commentRule(getActionForm("RESOLVE")).required).toBe(true);
    expect(commentRule(getActionForm("ON_HOLD"), reason("ON_HOLD_REASON_FUND_UNAVAILABLE")).required).toBe(false);
    expect(commentRule(getActionForm("ON_HOLD"), reason("ON_HOLD_REASON_OTHER")).required).toBe(true);
  });

  it("marks the comment required where a minimum length is asked for", () => {
    expect(commentRule(getActionForm("ASSIGN", "OUT_OF_SCOPE"), undefined, "OUT_OF_SCOPE").required).toBe(true);
    expect(commentRule(getActionForm("ASSIGN"), undefined, "PENDINGFORASSIGNMENT").required).toBe(false);
    expect(
      commentRule(getActionForm("RESOLVE", "RMS_DEVICE_PENDING_TECH_POC"), undefined, "RMS_DEVICE_PENDING_TECH_POC").required,
    ).toBe(true);
  });

  it("hides the comment for out of warranty and spare part, which have their own answers", () => {
    expect(commentRule(getActionForm("OUT_OF_WARRANTY")).show).toBe(false);
    expect(commentRule(getActionForm("SPARE_PART_NEEDED")).show).toBe(false);
  });
});

describe("validateAction", () => {
  it("asks for the assessed issue's sub-type once a type is picked, and lets a blank one through", () => {
    const form = getActionForm("CLOSE");
    expect(validateAction(form, values({ assessedIssue: { type: "Battery", subType: "" } }))?.key).toBe("IM_ASSESSED_SUB_TYPE_REQUIRED");
    expect(validateAction(form, values({ assessedIssue: { type: "Battery", subType: "Burnt" } }))).toBeUndefined();
    expect(validateAction(form, values({ assessedIssue: { type: "", subType: "" } }))).toBeUndefined();
  });

  it("needs a reason, then a comment, before a reopen goes through", () => {
    const form = getActionForm("REOPEN");
    expect(validateAction(form, values())?.key).toBe("CS_REOPEN_REASON_MANDATORY");
    expect(validateAction(form, values({ reason: reason("CS_REOPEN_OPTION_ONE") }))?.key).toBe("CS_MANDATORY_COMMENTS");
    expect(
      validateAction(form, values({ reason: reason("CS_REOPEN_OPTION_ONE"), comments: "Still not charging" })),
    ).toBeUndefined();
  });

  it("needs an assignee to assign, and 50 characters of comment on an out of scope ticket", () => {
    expect(validateAction(getActionForm("ASSIGN"), values())?.key).toBe("CS_ASSIGNEE_MANDATORY");
    const outOfScope = getActionForm("ASSIGN", "OUT_OF_SCOPE");
    expect(validateAction(outOfScope, values({ assigneeUuid: "v1", comments: "short" }), "OUT_OF_SCOPE")?.key).toBe(
      "ASSIGN_OOS_TICKET_COMMENT_MANDATORY",
    );
    expect(validateAction(outOfScope, values({ assigneeUuid: "v1", comments: "x".repeat(50) }), "OUT_OF_SCOPE")).toBeUndefined();
  });

  it("needs a comment and a file to resolve, except a tech POC's RMS resolution which needs 100 characters", () => {
    const resolve = getActionForm("RESOLVE");
    expect(validateAction(resolve, values())?.key).toBe("CS_MANDATORY_COMMENTS");
    expect(validateAction(resolve, values({ comments: "Fixed" }))?.key).toBe("CS_MANDATORY_FILE_UPLOAD");
    expect(validateAction(resolve, values({ comments: "Fixed", documentCount: 1 }))).toBeUndefined();

    const techPoc = getActionForm("RESOLVE", "RMS_DEVICE_PENDING_TECH_POC");
    expect(validateAction(techPoc, values({ comments: "Fixed" }), "RMS_DEVICE_PENDING_TECH_POC")?.key).toBe(
      "RMS_TECH_POC_RESOLUTION_COMMENT_MANDATORY",
    );
  });

  it("needs Resolved By and a file for the CRM's Resolve, with an optional comment of up to 500 characters", () => {
    const state = "PENDINGFORASSIGNMENT";
    const form = getActionForm("RESOLVE", state);
    const picked = reason("RESOLVED_BY_SELCO_CRM");

    expect(validateAction(form, values({ documentCount: 1 }), state)?.key).toBe("IM_RESOLVED_BY_MANDATORY");
    expect(validateAction(form, values({ reason: picked }), state)?.key).toBe("CS_MANDATORY_FILE_UPLOAD");
    expect(validateAction(form, values({ reason: picked, documentCount: 1 }), state)).toBeUndefined();
    expect(validateAction(form, values({ reason: picked, videoCount: 1 }), state)).toBeUndefined();
    expect(validateAction(form, values({ reason: picked, documentCount: 1, comments: "x".repeat(500) }), state)).toBeUndefined();
    expect(validateAction(form, values({ reason: picked, documentCount: 1, comments: "x".repeat(501) }), state)?.key).toBe(
      "IM_COMMENT_MAX_500",
    );
  });

  it("lets Assign through with only a vendor picked, and an RMS Device assign with nothing filled in", () => {
    for (const state of ["PENDINGFORASSIGNMENT", "PENDINGFORASSIGNMENT_THEFT"]) {
      expect(validateAction(getActionForm("ASSIGN", state), values({ assigneeUuid: "v1" }), state)).toBeUndefined();
    }
    const rms = "PENDINGFORASSIGNMENT_RMS_DEVICE";
    expect(validateAction(getActionForm("ASSIGN", rms), values(), rms)).toBeUndefined();
  });

  it("declines a Duplicate without a comment, but needs one for Other", () => {
    const form = getActionForm("REJECT");
    expect(validateAction(form, values({ reason: reason("DUPLICATE") }))).toBeUndefined();
    expect(validateAction(form, values({ reason: reason("OTHER", true) }))?.key).toBe("CS_MANDATORY_COMMENTS");
    expect(validateAction(form, values({ reason: reason("OTHER", true), comments: "Raised by mistake" }))).toBeUndefined();
  });

  it("checks every out of warranty answer and the quotation", () => {
    const form = getActionForm("OUT_OF_WARRANTY");
    const answers = {
      oowIssue: "Burnt",
      oowRootCause: "Surge",
      oowRecommendedSolution: "Replace",
      oowTimeToResolve: "2 days",
      oowTotalCostOfSolution: "20000000",
    };
    expect(validateAction(form, values({ oow: answers }))?.key).toBe("CS_SOLUTION_COST_MANDATORY");
    expect(validateAction(form, values({ oow: { ...answers, oowTotalCostOfSolution: "5000" } }))?.key).toBe(
      "CS_MANDATORY_FILE_UPLOAD",
    );
    expect(validateAction(form, values({ oow: { ...answers, oowTotalCostOfSolution: "5000" }, documentCount: 1 }))).toBeUndefined();
  });

  it("needs two to five photos for a spare part", () => {
    const form = getActionForm("SPARE_PART_NEEDED");
    const spc = { spcRootAnalysis: "Burnt fuse", spcSparePartToBeReplaced: "Fuse" };
    expect(validateAction(form, values({ spc, documentCount: 1 }))?.key).toBe("SPARE_PART_NEEDED_MIN_FILE_ERROR");
    expect(validateAction(form, values({ spc, documentCount: 2 }))).toBeUndefined();
  });

  it("checks documents and videos against their own limits, not their total", () => {
    const statusUpdate = getActionForm("STATUS_UPDATE");
    const update = { comments: "Waiting for the part" };
    expect(validateAction(statusUpdate, values({ ...update, documentCount: 5, videoCount: 2 }))).toBeUndefined();
    expect(validateAction(statusUpdate, values({ ...update, documentCount: 6 }))?.key).toBe("OOW_STATUS_UPDATE_MAX_FILE_ERROR");
    expect(validateAction(statusUpdate, values({ ...update, documentCount: 1, videoCount: 3 }))?.key).toBe("IM_VIDEOS_TOO_MANY");

    const rejectOutOfScope = getActionForm("REJECT", "OUT_OF_SCOPE");
    const reject = { reason: reason("REJECT_OOS_OPTION_ONE") };
    expect(validateAction(rejectOutOfScope, values({ ...reject, documentCount: 3, videoCount: 1 }), "OUT_OF_SCOPE")).toBeUndefined();
    expect(validateAction(rejectOutOfScope, values({ ...reject, documentCount: 4 }), "OUT_OF_SCOPE")?.key).toBe(
      "REJECT_OOS_TICKET_MAX_FILE_ERROR",
    );
    expect(validateAction(rejectOutOfScope, values({ ...reject, videoCount: 2 }), "OUT_OF_SCOPE")?.key).toBe("IM_VIDEOS_TOO_MANY");
  });

  it("still takes a video alone as the required file", () => {
    const statusUpdate = getActionForm("STATUS_UPDATE");
    expect(validateAction(statusUpdate, values({ comments: "Update", videoCount: 1 }))).toBeUndefined();
  });
});

describe("resolveAssignee", () => {
  const context = { picked: "picked", selfUuid: "me", currentOwnerUuid: "owner", outOfWarrantyVendorUuid: "vendor" };

  it("sends each action to the right person, as micro-ui does", () => {
    expect(resolveAssignee("ASSIGN", context)).toBe("picked");
    expect(resolveAssignee("REJECT", context)).toBe("me");
    expect(resolveAssignee("ON_HOLD", context)).toBe("owner");
    expect(resolveAssignee("SPARE_PART_NEEDED", context)).toBe("owner");
    expect(resolveAssignee("REVISE", context)).toBe("vendor");
    expect(resolveAssignee("REOPEN", { selfUuid: "me" })).toBeUndefined();
  });
});

describe("previousOutOfWarrantyAnswers", () => {
  it("starts a revised quotation from the last answers", () => {
    const incident = makeIncident({ additionalDetail: { oowResponses: [{ oowIssue: "Old" }, { oowIssue: "New", oowTotalCostOfSolution: 500 }] } });
    expect(previousOutOfWarrantyAnswers(incident)).toMatchObject({ oowIssue: "New", oowTotalCostOfSolution: "500" });
    expect(previousOutOfWarrantyAnswers(makeIncident())).toBeUndefined();
  });
});

describe("buildActionRequest", () => {
  describe("assessed issue", () => {
    const base = { comments: "Fixed", documents: [] };
    const current = { type: "Battery", subType: "Burnt", action: "ASSIGN", by: "u1", at: 1 };

    it("sends a new one in workflow.additionalDetail", () => {
      const incident = makeIncident({ additionalDetail: { assessedIssue: current } });
      const request = buildActionRequest(incident, {}, "RESOLVE", { ...base, assessedIssue: { type: "Battery", subType: "NotCharging" } });

      expect(request.workflow.additionalDetail).toEqual({ assessedIssue: { type: "Battery", subType: "NotCharging" } });
      expect(request.incident.additionalDetail).toEqual({ assessedIssue: current });
    });

    it("sends nothing when it is blank or the same as the current one", () => {
      const incident = makeIncident({ additionalDetail: { assessedIssue: current } });

      for (const assessedIssue of [undefined, { type: "", subType: "" }, { type: "Battery", subType: "Burnt" }]) {
        expect(buildActionRequest(incident, {}, "RESOLVE", { ...base, assessedIssue }).workflow.additionalDetail).toBeUndefined();
      }
    });

    it("never resends the loaded workflow's answers", () => {
      const request = buildActionRequest(makeIncident(), { action: "ASSIGN", additionalDetail: { resolvedBy: "OLD" } }, "RESOLVE", base);
      expect(request.workflow.additionalDetail).toBeUndefined();
    });
  });

  it("saves the reopen reason on the ticket and the workflow, with trimmed comments and the files", () => {
    const incident = makeIncident({ additionalDetail: { reopenreason: ["Old"], fileStoreId: [] } });
    const documents = [{ fileStoreId: "f1", documentUid: "", documentType: "application/pdf", additionalDetails: {} }];
    const request = buildActionRequest(incident, { action: "RESOLVE", rating: 3 }, "REOPEN", {
      comments: "  Not fixed  ",
      documents,
      reason: reason("CS_REOPEN_OPTION_ONE"),
    });

    expect(request.incident.additionalDetail).toEqual({ reopenreason: ["Old", "CS_REOPEN_OPTION_ONE text"], fileStoreId: [] });
    expect(request.workflow).toEqual({
      action: "REOPEN",
      rating: 3,
      assignes: null,
      comments: "Not fixed",
      verificationDocuments: documents,
      reopenreason: "CS_REOPEN_OPTION_ONE text",
    });
    expect(incident.additionalDetail?.reopenreason).toEqual(["Old"]);
  });

  it("saves each action's reason in micro-ui's shape", () => {
    const base = { comments: "", documents: [] };
    expect(buildActionRequest(makeIncident(), {}, "SENDBACK", { ...base, reason: reason("WRONG") }).workflow.sendBackReason).toEqual({
      reason: "WRONG text",
    });
    expect(buildActionRequest(makeIncident(), {}, "ON_HOLD", { ...base, reason: reason("ON_HOLD_REASON_OTHER") }).workflow.onHoldReason).toEqual({
      reason: "ON_HOLD_REASON_OTHER",
    });
    expect(
      buildActionRequest(makeIncident(), {}, "ASSIGN", { ...base, assigneeUuid: "v1" }).workflow,
    ).toMatchObject({ action: "ASSIGN", assignes: ["v1"] });
    const spc = { spcRootAnalysis: "Burnt", spcSparePartToBeReplaced: "Fuse" };
    expect(buildActionRequest(makeIncident(), {}, "SPARE_PART_NEEDED", { ...base, spc }).incident.additionalDetail?.spcResponses).toEqual([spc]);
  });
});

describe("isAlreadyActioned", () => {
  it("is true only for a 409", () => {
    expect(isAlreadyActioned({ response: { status: 409 } })).toBe(true);
    expect(isAlreadyActioned({ response: { status: 400 } })).toBe(false);
    expect(isAlreadyActioned(new Error("Network Error"))).toBe(false);
    expect(isAlreadyActioned(undefined)).toBe(false);
  });
});

describe("actionErrorMessage", () => {
  it("says the ticket was already actioned on a 409", () => {
    const error = { response: { status: 409, data: { Errors: [{ code: "INVALID_ACTION", message: "Stale" }] } } };
    expect(actionErrorMessage(error)).toEqual({
      key: "IM_TICKET_ALREADY_ACTIONED",
      fallback: "This ticket was already actioned, reassigned or closed by someone else. The page has been refreshed.",
    });
  });

  it("uses a coded 400's code as the key and its message as the fallback", () => {
    const error = {
      response: { status: 400, data: { Errors: [{ code: "ACTION_OUTSIDE_JURISDICTION", message: "Outside your area" }] } },
    };
    expect(actionErrorMessage(error)).toEqual({ key: "ACTION_OUTSIDE_JURISDICTION", fallback: "Outside your area" });
  });
});
