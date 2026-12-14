import { describe, expect, it } from "vitest";
import { INBOX_STATUS_GROUPS } from "../constants/inbox";
import {
  buildInboxStatusOptions,
  selectedStatusOptionCodes,
  statusesForOptionCodes,
} from "./inbox-status-options";

describe("buildInboxStatusOptions", () => {
  it("lists every status group, in order, even with no counts", () => {
    const options = buildInboxStatusOptions(undefined);
    expect(options.map((option) => option.code)).toEqual(INBOX_STATUS_GROUPS.map((group) => group.code));
    expect(options.every((option) => option.count === 0)).toBe(true);
  });

  it("sums the counts of every status in a group", () => {
    const options = buildInboxStatusOptions([
      { statusid: "PENDINGFORASSIGNMENT", count: 2 },
      { statusid: "PENDINGFORASSIGNMENT_THEFT", count: 3 },
    ]);
    expect(options.find((option) => option.code === "PENDINGFORASSIGNMENT")?.count).toBe(5);
  });

  it("appends a reported status that no group covers", () => {
    const options = buildInboxStatusOptions([{ statusid: "SOME_NEW_STATUS", count: 4 }]);
    expect(options.at(-1)).toEqual({ code: "SOME_NEW_STATUS", statuses: ["SOME_NEW_STATUS"], count: 4 });
  });

  it("always lists RMS Device and both Out of Scope steps, each on its own", () => {
    const options = buildInboxStatusOptions([{ statusid: "PENDING_RESOLUTION_OUT_OF_SCOPE", count: 3 }]);
    expect(options.slice(-3)).toEqual([
      { code: "RMS_DEVICE_PENDING_TECH_POC", statuses: ["RMS_DEVICE_PENDING_TECH_POC"], count: 0 },
      { code: "OUT_OF_SCOPE", statuses: ["OUT_OF_SCOPE"], count: 0 },
      { code: "PENDING_RESOLUTION_OUT_OF_SCOPE", statuses: ["PENDING_RESOLUTION_OUT_OF_SCOPE"], count: 3 },
    ]);
    expect(options).toHaveLength(15);
  });
});

describe("selectedStatusOptionCodes", () => {
  const options = buildInboxStatusOptions([]);

  it("selects an option only when all of its statuses are filtered on", () => {
    expect(selectedStatusOptionCodes(options, ["PENDINGFORASSIGNMENT", "RESOLVED"])).toEqual(["RESOLVED"]);
    expect(
      selectedStatusOptionCodes(options, [
        "PENDINGFORASSIGNMENT",
        "PENDINGFORASSIGNMENT_THEFT",
        "PENDINGFORASSIGNMENT_RMS_DEVICE",
      ]),
    ).toEqual(["PENDINGFORASSIGNMENT"]);
  });
});

describe("statusesForOptionCodes", () => {
  it("expands the picked options into their workflow statuses", () => {
    const options = buildInboxStatusOptions([]);
    expect(statusesForOptionCodes(options, ["RESOLVED", "OUT_OF_WARRANTY_PENDING_TECH_POC"])).toEqual([
      "RESOLVED",
      "OUT_OF_WARRANTY_PENDING_TECH_POC",
      "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2",
    ]);
  });
});
