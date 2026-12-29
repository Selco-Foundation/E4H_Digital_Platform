import { describe, expect, it } from "vitest";
import type { Incident } from "../types/incident-details";
import {
  type ActionValues,
  actionMenuLabel,
  actionUsage,
  actionErrorMessage,
  buildActionRequest,
  commentRule,
  getActionForm,
  isAlreadyActioned,
  listTicketActions,
  parseCost,
  costTotal,
  lastSparePartSubmission,
  outOfScopeVendorUuid,
  previousOutOfWarrantyAnswers,
  previousQuotationCosts,
  sendBacksUsed,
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
    oow: { issueObserved: "", fixRequired: "", componentCost: "", transportCost: "" },
    spc: { issueObserved: "", sparePartToReplace: "" },
    resolve: { issueObserved: "", resolutionProvided: "" },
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
    expect(getActionForm("SPARE_PART_NEEDED").documents).toMatchObject({ min: 1, max: 5, accept: ".jpg,.jpeg,.png" });
    expect(getActionForm("RESOLVE", "RMS_DEVICE_PENDING_TECH_POC").documents).toMatchObject({ required: true, min: 1 });
    expect(getActionForm("REOPEN").documents.required).toBe(false);
    expect(getActionForm("STATUS_UPDATE").documents.max).toBe(5);
  });

  it("takes up to 5 files and 2 videos by default, and fewer where an action has its own rule", () => {
    expect(getActionForm("REOPEN").documents).toMatchObject({ max: 5, videoMax: 2, accept: ".pdf,.jpg,.jpeg,.png" });
    expect(getActionForm("DECLINE").documents).toMatchObject({ max: 5, videoMax: 2 });
    expect(getActionForm("RESOLVE").documents).toMatchObject({ max: 5, videoMax: 2 });
    expect(getActionForm("OUT_OF_WARRANTY").documents).toMatchObject({ max: 5, videoMax: 0 });
    expect(getActionForm("SPARE_PART_NEEDED").documents).toMatchObject({ max: 5, videoMax: 2 });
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

  it("gives the vendor's Resolve its own form at every vendor state: signed proof (photos, PDF, videos) and a Resolve button", () => {
    const states = [
      "PENDINGRESOLUTION",
      "PENDING_RESOLUTION_SENT_BACK",
      "PENDING_RESOLUTION_OUT_OF_SCOPE",
      "PENDING_RESOLUTION_SPARE_PART_NEEDED",
      "PENDING_RESOLUTION_OUT_OF_WARRANTY",
      "RMS_DEVICE_PENDINGRESOLUTION",
    ];
    for (const state of states) {
      const form = getActionForm("RESOLVE", state);
      expect(form.vendorResolve).toBe(true);
      expect(form.reason).toBeUndefined();
      expect(form.documents).toMatchObject({
        label: { key: "IM_PROOF_WITH_SIGNATURE" },
        required: true,
        min: 1,
        max: 5,
        videoMax: 2,
        accept: ".pdf,.jpg,.jpeg,.png",
      });
      expect(form.submitLabel).toEqual({ key: "IM_SUBMIT_RESOLVE", fallback: "Resolve" });
    }

    expect(getActionForm("RESOLVE", "PENDINGFORASSIGNMENT").vendorResolve).toBe(false);
    expect(getActionForm("RESOLVE", "RMS_DEVICE_PENDING_TECH_POC").vendorResolve).toBe(false);
    expect(getActionForm("SPARE_PART_NEEDED", "PENDINGRESOLUTION").vendorResolve).toBe(false);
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

  it("has no comment for the vendor's Resolve, whose two answers take its place", () => {
    expect(commentRule(getActionForm("RESOLVE", "PENDINGRESOLUTION"), undefined, "PENDINGRESOLUTION")).toEqual({
      show: false,
      required: false,
    });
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

  it("needs a comment and a file to resolve", () => {
    const resolve = getActionForm("RESOLVE");
    expect(validateAction(resolve, values())?.key).toBe("CS_MANDATORY_COMMENTS");
    expect(validateAction(resolve, values({ comments: "Fixed" }))?.key).toBe("CS_MANDATORY_FILE_UPLOAD");
    expect(validateAction(resolve, values({ comments: "Fixed", documentCount: 1 }))).toBeUndefined();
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

  describe("the vendor's Resolve", () => {
    const state = "PENDINGRESOLUTION";
    const form = getActionForm("RESOLVE", state);
    const valid = { issueObserved: "Panel cable burnt", resolutionProvided: "Replaced the cable" };
    const check = (resolve: Partial<typeof valid>, overrides: Partial<ActionValues> = {}) =>
      validateAction(form, values({ resolve: { ...valid, ...resolve }, documentCount: 1, ...overrides }), state)?.key;

    it("goes through with both answers and a proof file, and no comment", () => {
      expect(check({})).toBeUndefined();
      expect(check({}, { documentCount: 0, videoCount: 1 })).toBeUndefined();
    });

    it("needs both answers at 10 to 500 characters", () => {
      expect(check({ issueObserved: "" })).toBe("IM_TEXT_LENGTH_10_500");
      expect(check({ resolutionProvided: "" })).toBe("IM_TEXT_LENGTH_10_500");
      expect(check({ issueObserved: "x".repeat(9) })).toBe("IM_TEXT_LENGTH_10_500");
      expect(check({ issueObserved: "x".repeat(10) })).toBeUndefined();
      expect(check({ resolutionProvided: "x".repeat(500) })).toBeUndefined();
      expect(check({ resolutionProvided: "x".repeat(501) })).toBe("IM_TEXT_LENGTH_10_500");
    });

    it("doesn't count spaces toward the minimum", () => {
      expect(check({ issueObserved: " ".repeat(20) })).toBe("IM_TEXT_LENGTH_10_500");
      expect(check({ resolutionProvided: `   ${"x".repeat(9)}   ` })).toBe("IM_TEXT_LENGTH_10_500");
      expect(check({ resolutionProvided: `   ${"x".repeat(500)}   ` })).toBeUndefined();
    });

    it("needs a proof file", () => {
      expect(check({}, { documentCount: 0 })).toBe("CS_MANDATORY_FILE_UPLOAD");
    });

    it("asks for the assessed issue's sub-type once a type is picked", () => {
      expect(check({}, { assessedIssue: { type: "Battery", subType: "" } })).toBeDefined();
      expect(check({}, { assessedIssue: { type: "Battery", subType: "Burnt" } })).toBeUndefined();
    });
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

  describe("Out of Warranty", () => {
    const form = getActionForm("OUT_OF_WARRANTY");
    const valid = { issueObserved: "Battery cells swollen", fixRequired: "Replace the battery bank", componentCost: "12000", transportCost: "800" };
    const check = (oow: Partial<typeof valid>, overrides: Partial<ActionValues> = {}) =>
      validateAction(form, values({ oow: { ...valid, ...oow }, documentCount: 1, ...overrides }))?.key;

    it("goes through with both answers, both costs and a quotation, with an Out of Warranty button", () => {
      expect(check({})).toBeUndefined();
      expect(form.submitLabel).toEqual({ key: "IM_SUBMIT_OUT_OF_WARRANTY", fallback: "Out of Warranty" });
      expect(getActionForm("SUBMIT").submitLabel.fallback).toBe("Submit");
    });

    it("needs the issue observed and the fix required at 10 to 500 characters, not counting spaces", () => {
      expect(check({ issueObserved: " ".repeat(20) })).toBe("IM_TEXT_LENGTH_10_500");
      expect(check({ fixRequired: "x".repeat(9) })).toBe("IM_TEXT_LENGTH_10_500");
      expect(check({ fixRequired: "x".repeat(501) })).toBe("IM_TEXT_LENGTH_10_500");
    });

    it("refuses a cost of 0, -1, 1.5, abc or blank, and takes any whole rupee amount", () => {
      for (const bad of ["0", "-1", "1.5", "abc", "", "  "]) {
        expect(check({ componentCost: bad })).toBe("IM_COST_INVALID");
        expect(check({ transportCost: bad })).toBe("IM_COST_INVALID");
      }
      expect(check({ componentCost: "1", transportCost: "1" })).toBeUndefined();
    });

    it("takes a total of up to 1 crore, and refuses one over it", () => {
      expect(check({ componentCost: "9999000", transportCost: "1000" })).toBeUndefined();
      expect(check({ componentCost: "9999000", transportCost: "1001" })).toBe("IM_TOTAL_COST_TOO_HIGH");
      expect(check({ componentCost: "50000000" })).toBe("IM_TOTAL_COST_TOO_HIGH");
    });

    it("asks for the quotation, as a PDF", () => {
      expect(check({}, { documentCount: 0 })).toBe("IM_QUOTATION_REQUIRED");
      expect(form.documents).toMatchObject({ required: true, min: 1, max: 5, videoMax: 0, accept: ".pdf" });
    });
  });

  describe("Out of Warranty after a spare part, and a revised quotation", () => {
    const costs = { issueObserved: "", fixRequired: "", componentCost: "12000", transportCost: "800" };

    for (const action of ["OOW_SPARE_PART", "SUBMIT_UPDATED_QUOTATION"] as const) {
      it(`${action} asks for the two costs and a PDF quotation only`, () => {
        const form = getActionForm(action);
        const check = (oow: Partial<typeof costs>, overrides: Partial<ActionValues> = {}) =>
          validateAction(form, values({ oow: { ...costs, ...oow }, documentCount: 1, ...overrides }))?.key;

        expect(form.costsOnly).toBe(true);
        expect(form.outOfWarranty).toBe(false);
        expect(form.documents).toMatchObject({ label: { key: "CS_ACTION_QUOTATION_DOCUMENT" }, required: true, min: 1, max: 5, videoMax: 0, accept: ".pdf" });
        expect(check({})).toBeUndefined();
        for (const bad of ["0", "-5", "1.5", "abc", ""]) {
          expect(check({ componentCost: bad })).toBe("IM_COST_INVALID");
          expect(check({ transportCost: bad })).toBe("IM_COST_INVALID");
        }
        expect(check({}, { documentCount: 0 })).toBe("IM_QUOTATION_REQUIRED");
      });
    }

    it("gives Out of Warranty after a spare part an optional comment of up to 500 characters and an Out of Warranty button", () => {
      const form = getActionForm("OOW_SPARE_PART");
      expect(form.commentMax).toBe(500);
      expect(commentRule(form)).toEqual({ show: true, required: false });
      expect(form.submitLabel).toEqual({ key: "IM_SUBMIT_OUT_OF_WARRANTY", fallback: "Out of Warranty" });
      expect(validateAction(form, values({ oow: costs, documentCount: 1, comments: "x".repeat(500) }))).toBeUndefined();
      expect(validateAction(form, values({ oow: costs, documentCount: 1, comments: "x".repeat(501) }))?.key).toBe("IM_COMMENT_MAX_500");
    });

    it("has no comment on a revised quotation", () => {
      const form = getActionForm("SUBMIT_UPDATED_QUOTATION");
      expect(commentRule(form).show).toBe(false);
      expect(form.commentMax).toBeUndefined();
      expect(form.submitLabel.fallback).toBe("Submit");
    });
  });

  describe("Spare-Part Change", () => {
    const form = getActionForm("SPARE_PART_NEEDED");
    const valid = { issueObserved: "Charge controller burnt", sparePartToReplace: "Charge controller" };
    const check = (spc: Partial<typeof valid>, overrides: Partial<ActionValues> = {}) =>
      validateAction(form, values({ spc: { ...valid, ...spc }, documentCount: 1, ...overrides }))?.key;

    it("goes through with both answers and one photo or one video", () => {
      expect(check({})).toBeUndefined();
      expect(check({}, { documentCount: 0, videoCount: 1 })).toBeUndefined();
      expect(check({}, { documentCount: 0 })).toBe("CS_MANDATORY_FILE_UPLOAD");
    });

    it("needs the issue observed at 10 to 500 characters, not counting spaces", () => {
      expect(check({ issueObserved: "x".repeat(9) })).toBe("IM_TEXT_LENGTH_10_500");
      expect(check({ issueObserved: " ".repeat(20) })).toBe("IM_TEXT_LENGTH_10_500");
      expect(check({ issueObserved: "x".repeat(500) })).toBeUndefined();
      expect(check({ issueObserved: "x".repeat(501) })).toBe("IM_TEXT_LENGTH_10_500");
    });

    it("needs the spare part at 5 to 100 characters, not counting spaces", () => {
      expect(check({ sparePartToReplace: "Fuse" })).toBe("IM_SPARE_PART_LENGTH");
      expect(check({ sparePartToReplace: "  Fuse  " })).toBe("IM_SPARE_PART_LENGTH");
      expect(check({ sparePartToReplace: "Fuses" })).toBeUndefined();
      expect(check({ sparePartToReplace: "x".repeat(100) })).toBeUndefined();
      expect(check({ sparePartToReplace: "x".repeat(101) })).toBe("IM_SPARE_PART_LENGTH");
    });

    it("takes photos and videos but refuses a PDF", () => {
      const { documents, submitLabel } = form;
      expect(documents).toMatchObject({ label: { key: "IM_FAULTY_PART_MEDIA" }, required: true, min: 1, videoMax: 2 });
      expect(documents.pattern.test("image/jpeg")).toBe(true);
      expect(documents.pattern.test("image/png")).toBe(true);
      expect(documents.pattern.test("application/pdf")).toBe(false);
      expect(documents.accept).not.toContain("pdf");
      expect(submitLabel).toEqual({ key: "IM_SUBMIT_SPARE_PART_CHANGE", fallback: "Spare Part Change" });
    });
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
  it("starts a revised quotation from the last answers, with the costs as text", () => {
    const last = { action: "OUT_OF_WARRANTY", by: "v1", at: 2, issueObserved: "New", fixRequired: "Replace", componentCost: 1200, transportCost: 300 };
    const incident = makeIncident({ additionalDetail: { oowResponses: [{ issueObserved: "Old" }, last] } });
    expect(previousOutOfWarrantyAnswers(incident)).toEqual({
      issueObserved: "New",
      fixRequired: "Replace",
      componentCost: "1200",
      transportCost: "300",
    });
    expect(previousOutOfWarrantyAnswers(makeIncident())).toBeUndefined();
  });

  it("leaves the form blank after an answer in the old shape", () => {
    const incident = makeIncident({ additionalDetail: { oowResponses: [{ oowIssue: "Burnt", oowTotalCostOfSolution: 500 }] } });
    expect(previousOutOfWarrantyAnswers(incident)).toEqual({ issueObserved: "", fixRequired: "", componentCost: "", transportCost: "" });
  });
});

describe("lastSparePartSubmission", () => {
  const step = (performedAction: string, fullImage: string[] = [], videos: Array<{ original?: string }> = []) => ({
    performedAction,
    thumbnailsToShow: { fullImage, videos },
  });

  it("takes the answers from the latest spcResponses entry and the files from the latest spare part step", () => {
    const incident = makeIncident({
      additionalDetail: {
        spcResponses: [
          { issueObserved: "Old issue", sparePartToReplace: "Old part" },
          { action: "SPARE_PART_NEEDED", by: "v1", at: 5, issueObserved: "Charge controller burnt", sparePartToReplace: "Charge controller" },
        ],
      },
    });
    const timeline = [
      step("SENDBACK"),
      step("SPARE_PART_NEEDED", ["new.jpg"], [{ original: "new.mp4" }]),
      step("SPARE_PART_NEEDED", ["old.jpg"]),
    ];

    expect(lastSparePartSubmission(incident, timeline)).toEqual({
      issueObserved: "Charge controller burnt",
      sparePartToReplace: "Charge controller",
      images: ["new.jpg"],
      videos: [{ original: "new.mp4" }],
    });
  });

  it("is empty without a spare part step, and shows only the files for an answer in the old shape", () => {
    expect(lastSparePartSubmission(makeIncident(), [step("ASSIGN")])).toBeUndefined();

    const old = makeIncident({ additionalDetail: { spcResponses: [{ spcRootAnalysis: "Burnt", spcSparePartToBeReplaced: "Fuse" }] } });
    expect(lastSparePartSubmission(old, [step("SPARE_PART_NEEDED", ["a.jpg"])])).toEqual({
      issueObserved: "",
      sparePartToReplace: "",
      images: ["a.jpg"],
      videos: [],
    });
  });
});

describe("parseCost and costTotal", () => {
  it("reads whole rupee amounts of at least 1 only", () => {
    expect(parseCost("1200")).toBe(1200);
    expect(parseCost(" 75 ")).toBe(75);
    for (const bad of ["0", "-5", "1.5", "abc", "1e3", ""]) {
      expect(parseCost(bad)).toBeUndefined();
    }
  });

  it("adds the two costs, and gives nothing until both are valid", () => {
    expect(costTotal("1200", "300")).toBe(1500);
    expect(costTotal("1200", "")).toBeUndefined();
    expect(costTotal("88.5", "300")).toBeUndefined();
    expect(costTotal("1.5", "abc")).toBeUndefined();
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

    it("sends the vendor's Resolve answers trimmed beside it, and saves nothing on the ticket", () => {
      const incident = makeIncident({ additionalDetail: { assessedIssue: current } });
      const request = buildActionRequest(incident, {}, "RESOLVE", {
        ...base,
        resolve: { issueObserved: "  Panel cable burnt  ", resolutionProvided: " Replaced the cable " },
        assessedIssue: { type: "Battery", subType: "NotCharging" },
      });

      expect(request.workflow.additionalDetail).toEqual({
        assessedIssue: { type: "Battery", subType: "NotCharging" },
        issueObserved: "Panel cable burnt",
        resolutionProvided: "Replaced the cable",
      });
      expect(request.incident.additionalDetail).toEqual({ assessedIssue: current });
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
  });

  it("sends the Out of Warranty answers trimmed and the costs as numbers, without the total, and saves nothing on the ticket", () => {
    const oow = { issueObserved: " Battery cells swollen ", fixRequired: "Replace the battery bank  ", componentCost: " 12000", transportCost: "800" };
    for (const action of ["OUT_OF_WARRANTY", "SUBMIT"] as const) {
      const request = buildActionRequest(makeIncident(), {}, action, { comments: "", documents: [], oow });
      expect(request.workflow.additionalDetail).toEqual({
        issueObserved: "Battery cells swollen",
        fixRequired: "Replace the battery bank",
        componentCost: 12000,
        transportCost: 800,
      });
      expect(request.workflow.oowResponses).toBeUndefined();
      expect(request.incident.additionalDetail?.oowResponses).toBeUndefined();
    }
  });

  it("sends only the costs, as numbers, for Out of Warranty after a spare part and a revised quotation", () => {
    const oow = { issueObserved: "", fixRequired: "", componentCost: "12000", transportCost: " 800 " };
    for (const action of ["OOW_SPARE_PART", "SUBMIT_UPDATED_QUOTATION"] as const) {
      const request = buildActionRequest(makeIncident(), {}, action, { comments: " Needs approval ", documents: [], oow });
      expect(request.workflow.additionalDetail).toEqual({ componentCost: 12000, transportCost: 800 });
      expect(request.workflow.comments).toBe("Needs approval");
      expect(request.incident.additionalDetail?.oowResponses).toBeUndefined();
    }
  });

  it("sends the Spare-Part Change answers trimmed in workflow.additionalDetail, and saves nothing on the ticket", () => {
    const spc = { issueObserved: "  Charge controller burnt ", sparePartToReplace: " Charge controller  " };
    const request = buildActionRequest(makeIncident(), {}, "SPARE_PART_NEEDED", { comments: "", documents: [], spc });

    expect(request.workflow.additionalDetail).toEqual({ issueObserved: "Charge controller burnt", sparePartToReplace: "Charge controller" });
    expect(request.workflow.spcResponses).toBeUndefined();
    expect(request.incident.additionalDetail?.spcResponses).toBeUndefined();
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

describe("comments with a length range", () => {
  const ranged = {
    ...getActionForm("REVISE"),
    commentMin: 10,
    commentMax: 500,
    commentLengthError: { key: "LENGTH_KEY", fallback: "Enter 10 to 500 characters" },
  };

  it("checks the trimmed comment against the form's range", () => {
    const check = (comments: string) => validateAction(ranged, values({ comments }))?.key;
    expect(check("  123456789  ")).toBe("LENGTH_KEY");
    expect(check("x".repeat(501))).toBe("LENGTH_KEY");
    expect(check("x".repeat(500))).toBeUndefined();
    expect(validateAction({ ...ranged, commentLengthError: undefined }, values({ comments: "short" }))?.key).toBe(
      "CS_MANDATORY_COMMENTS",
    );
  });
});

describe("the Tech PoC's actions on an RMS Device ticket", () => {
  const state = "RMS_DEVICE_PENDING_TECH_POC";

  it("gives Resolve a 10-500 character comment and at least one photo, PDF or video", () => {
    const form = getActionForm("RESOLVE", state);
    expect(form).toMatchObject({ commentMin: 10, commentMax: 500, submitLabel: { fallback: "Submit" } });
    expect(form.documents).toMatchObject({ required: true, min: 1, max: 5, videoMax: 2, accept: ".pdf,.jpg,.jpeg,.png" });
    expect(getActionForm("RESOLVE").commentMin).toBeUndefined();
  });

  it("needs 10 to 500 trimmed characters and a file to resolve", () => {
    const form = getActionForm("RESOLVE", state);
    const check = (comments: string, documentCount = 1, videoCount = 0) =>
      validateAction(form, values({ comments, documentCount, videoCount }), state)?.key;

    expect(check("")).toBe("CS_MANDATORY_COMMENTS");
    expect(check("  123456789  ")).toBe("IM_TEXT_LENGTH_10_500");
    expect(check("1234567890")).toBeUndefined();
    expect(check("x".repeat(501))).toBe("IM_TEXT_LENGTH_10_500");
    expect(check("1234567890", 0)).toBe("CS_MANDATORY_FILE_UPLOAD");
    expect(check("1234567890", 0, 1)).toBeUndefined();
  });

  it("builds Decline: a 10-500 character reason, an optional supporting document and a Decline button", () => {
    const form = getActionForm("DECLINE", state);
    expect(form).toMatchObject({
      title: { fallback: "Decline" },
      commentMin: 10,
      commentMax: 500,
      commentLabel: { key: "IM_DECLINE_REASON" },
      submitLabel: { key: "CS_ACTION_DECLINE", fallback: "Decline" },
      pickAssignee: false,
    });
    expect(form.reason).toBeUndefined();
    expect(form.documents).toMatchObject({ required: false, min: 0, max: 5, videoMax: 2, label: { key: "IM_SUPPORTING_DOCUMENT" } });
    expect(commentRule(form, undefined, state)).toEqual({ show: true, required: true });
  });

  it("needs a 10 to 500 character reason to decline, and no file", () => {
    const form = getActionForm("DECLINE", state);
    const check = (comments: string) => validateAction(form, values({ comments }), state)?.key;
    expect(check("")).toBe("CS_MANDATORY_COMMENTS");
    expect(check("Too short")).toBe("IM_TEXT_LENGTH_10_500");
    expect(check("Not a device fault")).toBeUndefined();
    expect(check("x".repeat(501))).toBe("IM_TEXT_LENGTH_10_500");
  });

  it("declines with the reason as the trimmed comment and no assignee", () => {
    const incident = makeIncident({ incidentType: "RMS Device", applicationStatus: state });
    const request = buildActionRequest(incident, {}, "DECLINE", { comments: "  Not a device fault  ", documents: [] });
    expect(request.workflow).toMatchObject({ action: "DECLINE", comments: "Not a device fault", assignes: null });
  });

  it("offers Resolve, Decline and Assign to the Tech PoC, and a plain Reopen to the CRM once declined", () => {
    const next = [
      { action: "RESOLVE", roles: ["COMPLAINT_FACILITATOR_2"] },
      { action: "DECLINE", roles: ["COMPLAINT_FACILITATOR_2"] },
      { action: "ASSIGN", roles: ["COMPLAINT_FACILITATOR_2"] },
    ];
    const pending = makeIncident({ incidentType: "RMS Device", applicationStatus: state });
    expect(listTicketActions(next, pending, ["COMPLAINT_FACILITATOR_2"])).toEqual(["RESOLVE", "DECLINE", "ASSIGN"]);

    const declined = makeIncident({ incidentType: "RMS Device", applicationStatus: "RMS_DEVICE_REJECTED" });
    expect(listTicketActions([{ action: "REOPEN", roles: ["COMPLAINT_ASSESSOR"] }], declined, ["COMPLAINT_ASSESSOR"])).toEqual([
      "REOPEN",
    ]);
  });
});

describe("reviewer actions", () => {
  const longEnough = "Vendor has not checked the wiring";

  it("names Assign by what it does at the state it's taken from", () => {
    expect(actionMenuLabel("ASSIGN", "OUT_OF_SCOPE").fallback).toBe("Issue fixed - assign back to vendor");
    expect(actionMenuLabel("ASSIGN", "PENDING_ASSIGNMENT_OUT_OF_WARRANTY").fallback).toBe("Assign to Vendor for Resolution");
    expect(actionMenuLabel("ASSIGN", "OUT_OF_WARRANTY_ON_HOLD").fallback).toBe("Assign to Vendor for Resolution");
    expect(actionMenuLabel("ASSIGN", "PENDING_SPOC_QUOTATION_REVIEW_ROUND_2").fallback).toBe("Assign to Vendor for Resolution");
    expect(actionMenuLabel("ASSIGN", "PENDINGFORASSIGNMENT")).toEqual({ key: "CS_ACTION_ASSIGN", fallback: "Assign" });
    expect(getActionForm("ASSIGN", "OUT_OF_SCOPE").title.key).toBe("IM_ACTION_ASSIGN_BACK_TO_VENDOR");
  });

  it("assigns back to the same vendor from out of scope without a picker, and to a picked one for a new vendor", () => {
    expect(getActionForm("ASSIGN", "OUT_OF_SCOPE").pickAssignee).toBe(false);
    expect(getActionForm("ASSIGN_NEW_VENDOR", "OUT_OF_SCOPE").pickAssignee).toBe(true);
    expect(buildActionRequest(makeIncident(), {}, "ASSIGN", { comments: "", documents: [] }).workflow.assignes).toBeNull();
  });

  it("needs a 10 to 500 character comment to send back", () => {
    for (const action of ["OOS_SEND_BACK", "OOW_SEND_BACK"] as const) {
      const form = getActionForm(action);
      expect(form).toMatchObject({ pickAssignee: false, commentMin: 10, commentMax: 500 });
      expect(commentRule(form)).toEqual({ show: true, required: true });
      expect(validateAction(form, values({ comments: "Too short" }))?.key).toBe("IM_TEXT_LENGTH_10_500");
      expect(validateAction(form, values({ comments: "x".repeat(501) }))?.key).toBe("IM_TEXT_LENGTH_10_500");
      expect(validateAction(form, values({ comments: longEnough }))).toBeUndefined();
    }
  });

  it("sends the updated quotation request to the vendor who quoted", () => {
    expect(resolveAssignee("REQUEST_UPDATED_QUOTATION", { outOfWarrantyVendorUuid: "vendor", picked: "x" })).toBe("vendor");
    expect(getActionForm("REQUEST_UPDATED_QUOTATION").pickAssignee).toBe(false);
  });

  it("starts an updated quotation from the latest one, else the out of warranty answer's costs", () => {
    const revised = makeIncident({
      additionalDetail: {
        oowResponses: [{ componentCost: 900, transportCost: 100 }],
        quotationRevisions: [
          { action: "SUBMIT_UPDATED_QUOTATION", componentCost: 1000, transportCost: 200 },
          { action: "SUBMIT_UPDATED_QUOTATION", componentCost: 1100, transportCost: 250 },
        ],
      },
    });
    expect(previousQuotationCosts(revised)).toEqual({ componentCost: "1100", transportCost: "250" });
    expect(
      previousQuotationCosts(makeIncident({ additionalDetail: { oowResponses: [{ componentCost: 900, transportCost: 100 }, { oowIssue: "x" }] } })),
    ).toEqual({ componentCost: "900", transportCost: "100" });
    expect(previousQuotationCosts(makeIncident())).toEqual({ componentCost: "", transportCost: "" });
  });

  it("reads each limited action's used and limit from the offered actions", () => {
    expect(
      actionUsage([
        { action: "OOS_SEND_BACK", used: 1, limit: 3 },
        { action: "ASSIGN" },
        { action: "UNKNOWN", used: 1, limit: 2 },
      ]),
    ).toEqual({ OOS_SEND_BACK: { used: 1, limit: 3 } });
  });

  it("counts the revisions used from the Tech PoC review round", () => {
    const offered = [{ action: "REVISE" }];
    expect(actionUsage(offered, "OUT_OF_WARRANTY_PENDING_TECH_POC")).toEqual({ REVISE: { used: 0, limit: 3 } });
    expect(actionUsage(offered, "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_3")).toEqual({ REVISE: { used: 2, limit: 3 } });
    expect(actionUsage([{ action: "APPROVE" }], "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4")).toEqual({});
  });

  it("counts the send-backs used at a review, from the server or else the history since the last new vendor", () => {
    expect(sendBacksUsed("OUT_OF_SCOPE", [{ action: "OOS_SEND_BACK", used: 2, limit: 3 }], [])).toEqual({ used: 2, limit: 3 });

    const history = [
      { action: "MARK_OUT_OF_SCOPE" },
      { action: "OOS_SEND_BACK" },
      { action: "MARK_OUT_OF_SCOPE" },
      { action: "OOS_SEND_BACK" },
      { action: "ASSIGN_NEW_VENDOR" },
      { action: "OOS_SEND_BACK" },
    ];
    expect(sendBacksUsed("OUT_OF_SCOPE", [{ action: "ASSIGN" }], history)).toEqual({ used: 2, limit: 3 });
    expect(sendBacksUsed("OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2", [], [{ action: "OOW_SEND_BACK" }])).toEqual({
      used: 1,
      limit: 3,
    });
    expect(sendBacksUsed("OUT_OF_SCOPE", [], [{ action: "ASSIGN_NEW_VENDOR" }, { action: "OOS_SEND_BACK" }])).toEqual({
      used: 0,
      limit: 3,
    });
    expect(sendBacksUsed("PENDINGRESOLUTION", [], history)).toBeUndefined();
  });

  it("finds the vendor who last marked the ticket out of scope", () => {
    const history = [
      { action: "MARK_OUT_OF_SCOPE", assigner: { uuid: "vendor-2" } },
      { action: "MARK_OUT_OF_SCOPE", assigner: { uuid: "vendor-1" } },
    ];
    expect(outOfScopeVendorUuid(history)).toBe("vendor-2");
    expect(outOfScopeVendorUuid([])).toBeUndefined();
  });
});
