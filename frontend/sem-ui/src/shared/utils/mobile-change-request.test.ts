import { describe, expect, it } from "vitest";
import {
  formatMobileChangeDate,
  formatMobileNumber,
  isWithinDays,
  toMobileChangeRequestPage,
  toMobileChangeRequestViews,
  canRequestMobileChange,
  createMobileChangeSchema,
  mobileChangeErrorMessage,
  sanitizeNewMobileInput,
} from "./mobile-change-request";

const t = (key: string) => key;

function errorWithCode(code: string) {
  return { response: { data: { Errors: [{ code }] } } };
}

describe("canRequestMobileChange", () => {
  it("is true only for users holding the COMPLAINANT role", () => {
    expect(canRequestMobileChange({ roles: [{ code: "EMPLOYEE" }, { code: "COMPLAINANT" }] })).toBe(true);
    expect(canRequestMobileChange({ roles: [{ code: "COMPLAINT_ASSESSOR" }] })).toBe(false);
    expect(canRequestMobileChange(null)).toBe(false);
  });

});

describe("sanitizeNewMobileInput", () => {
  it("keeps at most 10 digits", () => {
    expect(sanitizeNewMobileInput("98 765-43210 99")).toBe("9876543210");
  });
});

describe("createMobileChangeSchema", () => {
  const schema = createMobileChangeSchema(t, "9876543210");
  const messageFor = (value: string) =>
    schema.safeParse({ newMobileNumber: value }).error?.issues[0]?.message;

  it("accepts a valid, different 10-digit number", () => {
    expect(schema.safeParse({ newMobileNumber: "9123456789" }).success).toBe(true);
  });

  it("rejects empty, malformed and unchanged numbers", () => {
    expect(messageFor("")).toBe("Please enter the new mobile number");
    expect(messageFor("5123456789")).toBe("Enter a valid 10-digit mobile number starting with 6-9");
    expect(messageFor("98765")).toBe("Enter a valid 10-digit mobile number starting with 6-9");
    expect(messageFor("9876543210")).toBe(
      "New mobile number must be different from your registered mobile number",
    );
  });
});

describe("mobileChangeErrorMessage", () => {
  it("maps known backend codes to readable messages", () => {
    expect(mobileChangeErrorMessage(errorWithCode("MOBILE_CHANGE_REQUEST_ALREADY_PENDING"), t)).toBe(
      "You already have a mobile number change request pending with the CRM",
    );
  });

  it("falls back to a generic message for unknown codes and network errors", () => {
    expect(mobileChangeErrorMessage(errorWithCode("SOMETHING_NEW"), t)).toBe(
      "Something went wrong. Please try again",
    );
    expect(mobileChangeErrorMessage(new Error("Network Error"), t)).toBe(
      "Something went wrong. Please try again",
    );
  });
});

describe("formatMobileNumber", () => {
  it("groups a 10-digit number as 5 + 5", () => {
    expect(formatMobileNumber("8956452476")).toBe("89564 52476");
  });

  it("leaves any other length as it is", () => {
    expect(formatMobileNumber("12345")).toBe("12345");
  });
});

describe("toMobileChangeRequestViews", () => {
  it("maps each backend request to the view the profile uses", () => {
    const views = toMobileChangeRequestViews({
      MobileChangeRequests: [
        {
          id: "r1",
          status: "PENDING",
          currentMobileNumber: "9876543210",
          newMobileNumber: "9123456789",
          comment: "ok",
          actionTime: 5,
          auditDetails: { createdDate: 10 },
        },
      ],
    });

    expect(views).toEqual([
      {
        id: "r1",
        status: "PENDING",
        currentMobileNumber: "9876543210",
        newMobileNumber: "9123456789",
        comment: "ok",
        actionTime: 5,
        createdTime: 10,
        isPending: true,
      },
    ]);
  });

  it("returns an empty list for a response without requests", () => {
    expect(toMobileChangeRequestViews(undefined)).toEqual([]);
  });

  it("keeps the requester and facility the CRM queue shows", () => {
    const [view] = toMobileChangeRequestViews({
      MobileChangeRequests: [
        { id: "r1", userName: "Ravi", facilityId: "F1", facilityName: "PHC One", boundaryCode: "B1" },
      ],
    });

    expect(view).toMatchObject({
      userName: "Ravi",
      facilityId: "F1",
      facilityName: "PHC One",
      boundaryCode: "B1",
    });
  });
});

describe("toMobileChangeRequestPage", () => {
  it("returns the requests with the total count", () => {
    const page = toMobileChangeRequestPage({
      MobileChangeRequests: [{ id: "r1", status: "APPROVED" }],
      totalCount: 12,
    });

    expect(page.totalCount).toBe(12);
    expect(page.requests.map((request) => request.id)).toEqual(["r1"]);
  });

  it("returns an empty page for an empty response", () => {
    expect(toMobileChangeRequestPage(undefined)).toEqual({ requests: [], totalCount: 0 });
  });
});

describe("isWithinDays", () => {
  const day = 24 * 60 * 60 * 1000;

  it("is true inside the window and false outside or without a timestamp", () => {
    expect(isWithinDays(10 * day - day, 2, 10 * day)).toBe(true);
    expect(isWithinDays(10 * day - 3 * day, 2, 10 * day)).toBe(false);
    expect(isWithinDays(undefined, 2)).toBe(false);
  });
});

describe("formatMobileChangeDate", () => {
  it("formats as dd-mm-yyyy and returns empty text without a date", () => {
    expect(formatMobileChangeDate(new Date(2026, 4, 3).getTime())).toBe("03-05-2026");
    expect(formatMobileChangeDate(undefined)).toBe("");
  });
});
