import { describe, expect, it } from "vitest";
import type { AuthUser } from "@/shared";
import type { InboxItem, InboxSearchResponse, InboxStatusMapEntry } from "../types/inbox";
import { combineInboxResponses, normalizeInboxResponse, sumStatusCounts } from "./inbox-transform";

const SLA_MS_PER_DAY = 8 * 60 * 60 * 1000;

const END_USER = { uuid: "u-end", roles: [{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }] } as AuthUser;
const CRM_USER = { uuid: "u-crm", roles: [{ code: "EMPLOYEE" }, { code: "COMPLAINT_ASSESSOR" }] } as AuthUser;
const VENDOR_USER = { uuid: "u-vendor", roles: [{ code: "COMPLAINT_RESOLVER" }] } as AuthUser;

function makeItem({
  status = "PENDINGRESOLUTION",
  assigneeUuid,
  slaRemaining,
  totalSlaRemaining,
  incident = {},
}: {
  status?: string;
  assigneeUuid?: string;
  slaRemaining?: number;
  totalSlaRemaining?: number;
  incident?: Partial<NonNullable<InboxItem["businessObject"]["incident"]>>;
} = {}): InboxItem {
  return {
    businessObject: {
      incident: {
        incidentId: "KA-1",
        incidentType: "Battery",
        incidentSubType: "NotCharging",
        applicationStatus: status,
        tenantId: "ka",
        ...incident,
      },
      slaRemaining,
      totalSlaRemaining,
    },
    ProcessInstance: assigneeUuid ? { assignes: [{ uuid: assigneeUuid }] } : {},
  };
}

describe("combineInboxResponses", () => {
  it("maps the incident fields onto a row", () => {
    const [row] = combineInboxResponses([makeItem()], CRM_USER);

    expect(row).toMatchObject({
      incidentId: "KA-1",
      incidentType: "Battery",
      status: "PENDINGRESOLUTION",
      tenantId: "ka",
    });
  });

  it.each(["RESOLVED", "CLOSEDAFTERRESOLUTION", "REJECTED", "CLOSEDAFTERREJECTION", "OUT_OF_WARRANTY_ON_HOLD"])(
    "shows no SLA for %s",
    (status) => {
      const [row] = combineInboxResponses(
        [makeItem({ status, totalSlaRemaining: SLA_MS_PER_DAY, slaRemaining: SLA_MS_PER_DAY })],
        END_USER,
      );
      expect(row.sla).toBe("-");
    },
  );

  it("gives an end user the total SLA in 8-hour days, rounded up", () => {
    const [row] = combineInboxResponses([makeItem({ totalSlaRemaining: 2.5 * SLA_MS_PER_DAY })], END_USER);
    expect(row.sla).toBe("3");
  });

  it("marks an end user's ticket overdue when the total SLA is negative", () => {
    const [row] = combineInboxResponses([makeItem({ totalSlaRemaining: -1 })], END_USER);
    expect(row.sla).toBe("OVERDUE");
  });

  it("shows the assignee their own SLA", () => {
    const [row] = combineInboxResponses(
      [makeItem({ assigneeUuid: "u-vendor", slaRemaining: 4 * SLA_MS_PER_DAY })],
      VENDOR_USER,
    );
    expect(row.sla).toBe("4");
  });

  it("hides the SLA of a ticket assigned to someone else", () => {
    const [row] = combineInboxResponses(
      [makeItem({ assigneeUuid: "someone-else", slaRemaining: 4 * SLA_MS_PER_DAY })],
      VENDOR_USER,
    );
    expect(row.sla).toBe("-");
  });

  it("shows an unassigned ticket's SLA to the role that owns its status", () => {
    const [row] = combineInboxResponses(
      [makeItem({ status: "PENDINGFORASSIGNMENT", slaRemaining: SLA_MS_PER_DAY })],
      CRM_USER,
    );
    expect(row.sla).toBe("1");
  });

  it("hides an unassigned ticket's SLA from other roles", () => {
    const [row] = combineInboxResponses(
      [makeItem({ status: "PENDINGFORASSIGNMENT", slaRemaining: SLA_MS_PER_DAY })],
      VENDOR_USER,
    );
    expect(row.sla).toBe("-");
  });

  it("flags a potential duplicate only for CRM", () => {
    const item = makeItem({ incident: { isPotentialDuplicate: true } });
    expect(combineInboxResponses([item], CRM_USER)[0].potentialDuplicate).toBe(true);
    expect(combineInboxResponses([item], VENDOR_USER)[0].potentialDuplicate).toBe(false);
  });
});

describe("normalizeInboxResponse", () => {
  it("defaults total, items, and statusArray when the response omits them", () => {
    const result = normalizeInboxResponse({} as InboxSearchResponse);
    expect(result).toEqual({ total: 0, items: [], statusArray: [], nearingSlaCount: undefined });
  });

  it("passes through the raw response fields when present", () => {
    const response: InboxSearchResponse = {
      totalCount: 5,
      items: [makeItem()],
      statusMap: [{ statusid: "OPEN", count: 3 }],
      nearingSlaCount: 2,
    };
    const result = normalizeInboxResponse(response);
    expect(result).toEqual({
      total: 5,
      items: response.items,
      statusArray: response.statusMap,
      nearingSlaCount: 2,
    });
  });
});

describe("sumStatusCounts", () => {
  const statusArray: InboxStatusMapEntry[] = [
    { statusid: "OPEN", count: 3 },
    { statusid: "CLOSED", count: 2 },
    { statusid: "RESOLVED", count: 4 },
  ];

  it("sums the counts for entries whose statusid is in the given list", () => {
    expect(sumStatusCounts(statusArray, ["OPEN", "RESOLVED"])).toBe(7);
  });

  it("returns 0 when no entry matches", () => {
    expect(sumStatusCounts(statusArray, ["UNKNOWN"])).toBe(0);
  });

  it("treats a missing count as 0", () => {
    const entries: InboxStatusMapEntry[] = [{ statusid: "OPEN", count: undefined as unknown as number }];
    expect(sumStatusCounts(entries, ["OPEN"])).toBe(0);
  });

  it("returns 0 when statusArray is undefined", () => {
    expect(sumStatusCounts(undefined, ["OPEN"])).toBe(0);
  });
});

describe("an employee's own SLA once it has run out", () => {
  it("shows Overdue instead of negative days", () => {
    const techPoc = { uuid: "u-tech", roles: [{ code: "COMPLAINT_FACILITATOR_2" }] } as AuthUser;
    const pooled = makeItem({ status: "RMS_DEVICE_PENDING_TECH_POC", slaRemaining: -2 * SLA_MS_PER_DAY });
    expect(combineInboxResponses([pooled], techPoc)[0].sla).toBe("OVERDUE");

    const assigned = makeItem({ assigneeUuid: "u-vendor", slaRemaining: -1 });
    expect(combineInboxResponses([assigned], VENDOR_USER)[0].sla).toBe("OVERDUE");

    const onTime = makeItem({ status: "RMS_DEVICE_PENDING_TECH_POC", slaRemaining: 5 * SLA_MS_PER_DAY });
    expect(combineInboxResponses([onTime], techPoc)[0].sla).toBe("5");
  });
});
