import { describe, expect, it } from "vitest";

import {
  APPLICATION_STATUS,
  OPEN_DUPLICATE_APPLICATION_STATUSES,
  RESOLVED_APPLICATION_STATUSES,
  TERMINAL_APPLICATION_STATUSES,
} from "./workflow";

const ALL_STATUSES = Object.values(APPLICATION_STATUS);

describe("RESOLVED_APPLICATION_STATUSES", () => {
  it("only contains valid APPLICATION_STATUS values", () => {
    for (const status of RESOLVED_APPLICATION_STATUSES) {
      expect(ALL_STATUSES).toContain(status);
    }
  });

  it("contains exactly RESOLVED and CLOSED_AFTER_RESOLUTION", () => {
    expect([...RESOLVED_APPLICATION_STATUSES].sort()).toEqual(
      [APPLICATION_STATUS.RESOLVED, APPLICATION_STATUS.CLOSED_AFTER_RESOLUTION].sort(),
    );
  });
});

describe("TERMINAL_APPLICATION_STATUSES", () => {
  it("only contains valid APPLICATION_STATUS values", () => {
    for (const status of TERMINAL_APPLICATION_STATUSES) {
      expect(ALL_STATUSES).toContain(status);
    }
  });

  it("intersects RESOLVED_APPLICATION_STATUSES in exactly CLOSED_AFTER_RESOLUTION", () => {
    const intersection = TERMINAL_APPLICATION_STATUSES.filter((status) =>
      (RESOLVED_APPLICATION_STATUSES as readonly string[]).includes(status),
    );
    expect(intersection).toEqual([APPLICATION_STATUS.CLOSED_AFTER_RESOLUTION]);
  });

  it("does not include the still-open RESOLVED status", () => {
    expect(TERMINAL_APPLICATION_STATUSES).not.toContain(APPLICATION_STATUS.RESOLVED);
  });
});

describe("OPEN_DUPLICATE_APPLICATION_STATUSES", () => {
  it("is a comma-joined string of exactly the active (unresolved) statuses", () => {
    expect(OPEN_DUPLICATE_APPLICATION_STATUSES).toBe(
      [
        APPLICATION_STATUS.PENDING_FOR_RESOLUTION,
        APPLICATION_STATUS.OUT_OF_SCOPE_PENDING_POC,
        APPLICATION_STATUS.OUT_OF_SCOPE_PENDING_VENDOR,
        APPLICATION_STATUS.OUT_OF_WARRANTY_PENDING_VENDOR,
      ].join(","),
    );
  });

  it("excludes RESOLVED, so an issue can be raised again once it is resolved", () => {
    expect(OPEN_DUPLICATE_APPLICATION_STATUSES.split(",")).not.toContain(
      APPLICATION_STATUS.RESOLVED,
    );
  });

  it("excludes every terminal status, since a closed ticket can't count as an open duplicate", () => {
    const included = OPEN_DUPLICATE_APPLICATION_STATUSES.split(",");
    for (const status of TERMINAL_APPLICATION_STATUSES) {
      expect(included).not.toContain(status);
    }
  });
});
