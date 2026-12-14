import { describe, expect, it } from "vitest";
import type { Incident, WorkflowTimelineCheckpoint } from "../types/incident-details";
import { buildTicketTimeline, toTicketDetailFields } from "./ticket-summary";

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
  it("lists only the Figma's six fields, with keys for the coded values", () => {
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
      "Component",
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

  it("lists videos as documents", () => {
    const [entry] = buildTicketTimeline(
      [step({ performedAction: "RESOLVE", thumbnailsToShow: { videos: [{ original: "https://files/v/clip.mp4" }] } })],
      makeIncident(),
    );
    expect(entry.documents).toEqual([{ url: "https://files/v/clip.mp4", name: "clip.mp4", kind: "video" }]);
  });
});
