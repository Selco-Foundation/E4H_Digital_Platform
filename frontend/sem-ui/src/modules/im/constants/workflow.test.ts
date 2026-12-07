import { describe, expect, it } from "vitest";
import { INBOX_STATUS_GROUPS } from "./inbox";
import { RESOLVED_APPLICATION_STATUSES } from "./workflow";

describe("RESOLVED_APPLICATION_STATUSES", () => {
  it("are E4H inbox statuses", () => {
    const inboxStatuses = INBOX_STATUS_GROUPS.flatMap((group) => group.statuses);
    for (const status of RESOLVED_APPLICATION_STATUSES) {
      expect(inboxStatuses).toContain(status);
    }
  });
});
