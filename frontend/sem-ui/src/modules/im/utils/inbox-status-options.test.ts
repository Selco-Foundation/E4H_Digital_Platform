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

  it("always lists RMS device, even before any ticket is in that step", () => {
    const rms = buildInboxStatusOptions([]).find((option) => option.code === "RMS_DEVICE");
    expect(rms).toMatchObject({ statuses: ["RMS_DEVICE_PENDING_TECH_POC"], count: 0, label: { fallback: "RMS device" } });
  });

  it("lists every out-of-warranty, out-of-scope and spare-part step as one named option each", () => {
    const options = buildInboxStatusOptions([
      { statusid: "OUT_OF_WARRANTY_PENDING_TECH_POC", count: 1 },
      { statusid: "OUT_OF_WARRANTY_ON_HOLD", count: 2 },
      { statusid: "PENDING_RESOLUTION_OUT_OF_SCOPE", count: 3 },
      { statusid: "PENDING_RESOLUTION_SPARE_PART_NEEDED", count: 4 },
    ]);
    const byCode = new Map(options.map((option) => [option.code, option]));

    expect(byCode.get("OUT_OF_WARRANTY")).toMatchObject({
      count: 3,
      label: { key: "IM_STATUS_GROUP_OUT_OF_WARRANTY", fallback: "Out of warranty" },
    });
    expect(byCode.get("OUT_OF_SCOPE")).toMatchObject({ count: 3, label: { fallback: "Out of scope" } });
    expect(byCode.get("SPARE_PART_CHANGE")).toMatchObject({ count: 4, label: { fallback: "Spare part change" } });
    expect(options.map((option) => option.code)).toEqual(INBOX_STATUS_GROUPS.map((group) => group.code));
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
    expect(statusesForOptionCodes(options, ["RESOLVED", "SPARE_PART_CHANGE"])).toEqual([
      "RESOLVED",
      "PENDING_ASSIGNMENT_SPARE_PART_NEEDED",
      "PENDING_RESOLUTION_SPARE_PART_NEEDED",
    ]);
  });
});
