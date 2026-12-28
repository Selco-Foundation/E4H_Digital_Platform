import { describe, expect, it } from "vitest";
import type { AssignableUser, AssignmentRow } from "../types/field-plan";
import {
  buildAmcTemplateRequest,
  buildAmcUserInfoList,
  filledAmcRows,
  isAmcGeographyComplete,
  toAmcGeographyDetails,
  toAmcGeographyForm,
  toAmcUserRows,
  validateAmcUsers,
} from "./amc-wizard";
import { emptyAssignmentRow } from "./field-plan-wizard";

const users: AssignableUser[] = [
  { uuid: "u1", name: "Asha", emailId: "asha@x.in", organizationId: "o1", roleCodes: ["AMC_FIELD_STAFF"] },
  { uuid: "u2", name: "Ravi", emailId: "ravi@x.in", organizationId: "o2", roleCodes: ["AMC_SUPERVISOR"] },
];

const row = (overrides: Partial<AssignmentRow>): AssignmentRow => ({ ...emptyAssignmentRow("AMC"), ...overrides });

const filled = (overrides: Partial<AssignmentRow> = {}) =>
  row({ poNumber: "PO-1", organizationId: "o1", roleCode: "AMC_FIELD_STAFF", userUuid: "u1", ...overrides });

describe("AMC geography", () => {
  it("needs a district and a block", () => {
    expect(isAmcGeographyComplete({ districtCodes: ["D1"], blockCodes: ["B1"] })).toBe(true);
    expect(isAmcGeographyComplete({ districtCodes: ["D1"], blockCodes: [] })).toBe(false);
  });

  it("reads an existing AMC's places, stored as codes, objects or JSON text", () => {
    expect(toAmcGeographyForm({ id: "c1", geographyDetails: { state: "KA", districts: ["D1"], blocks: [{ code: "B1" }] } })).toEqual(
      { districtCodes: ["D1"], blockCodes: ["B1"] },
    );
    expect(toAmcGeographyForm({ id: "c1", geographyDetails: JSON.stringify({ districts: [{ code: "D2" }], blocks: ["B2"] }) })).toEqual(
      { districtCodes: ["D2"], blockCodes: ["B2"] },
    );
    expect(toAmcGeographyForm({ id: "c1", geographyDetails: "not json" })).toEqual({ districtCodes: [], blockCodes: [] });
    expect(toAmcGeographyForm(null)).toEqual({ districtCodes: [], blockCodes: [] });
  });

  it("stores the places as codes under the project's state", () => {
    expect(toAmcGeographyDetails({ districtCodes: ["D1"], blockCodes: ["B1"] }, "KA")).toEqual({
      state: "KA",
      districts: ["D1"],
      blocks: ["B1"],
    });
  });
});

describe("toAmcUserRows", () => {
  it("lists an existing AMC's users oldest first, with each user's organisation", () => {
    const rows = toAmcUserRows(
      {
        id: "c1",
        assignments: [
          { assignedUser: "u2", role: { code: "AMC_SUPERVISOR" }, pocNumber: "PO-1", auditDetails: { createdTime: 2 } },
          { assignedUser: "u1", role: { code: "AMC_FIELD_STAFF" }, pocNumber: "PO-1", auditDetails: { createdTime: 1 } },
        ],
      },
      users,
    );

    expect(rows.map(({ userUuid, organizationId, roleCode, poNumber, activityCode }) => ({ userUuid, organizationId, roleCode, poNumber, activityCode }))).toEqual([
      { userUuid: "u1", organizationId: "o1", roleCode: "AMC_FIELD_STAFF", poNumber: "PO-1", activityCode: "AMC" },
      { userUuid: "u2", organizationId: "o2", roleCode: "AMC_SUPERVISOR", poNumber: "PO-1", activityCode: "AMC" },
    ]);
  });

  it("starts with one empty row when there is no AMC or no user", () => {
    const [only, ...rest] = toAmcUserRows(null, users);
    expect(rest).toEqual([]);
    expect(only).toMatchObject({ activityCode: "AMC", poNumber: "", userUuid: "" });
  });
});

describe("validateAmcUsers", () => {
  it("flags the missing fields of started rows only, never the dates", () => {
    const started = filled({ userUuid: "" });
    const { errors, hasMissing, hasMixedPoNumbers } = validateAmcUsers([started, row({})]);

    expect(errors).toEqual({ [started.key]: { userUuid: true } });
    expect(hasMissing).toBe(true);
    expect(hasMixedPoNumbers).toBe(false);
  });

  it("refuses users on different PO numbers, ignoring removed rows", () => {
    expect(validateAmcUsers([filled(), filled({ poNumber: "PO-2" })]).hasMixedPoNumbers).toBe(true);
    expect(validateAmcUsers([filled(), filled({ poNumber: "PO-2", removed: true })]).hasMixedPoNumbers).toBe(false);
  });

  it("keeps only the started, kept rows", () => {
    const kept = filled();
    expect(filledAmcRows([kept, row({}), filled({ removed: true })])).toEqual([kept]);
  });
});

describe("buildAmcUserInfoList", () => {
  it("groups the users by organisation, as the AMC ingestion reads them", () => {
    const list = buildAmcUserInfoList(
      [filled(), filled({ organizationId: "o2", roleCode: "AMC_SUPERVISOR", userUuid: "u2", poNumber: " PO-1 " }), row({})],
      {
        users,
        organisations: [{ id: "o1", name: "Org One" }],
        activity: { code: "AMC", name: "AMC", roles: [{ code: "AMC_FIELD_STAFF", name: "Field Staff" }] },
        projectId: "p1",
        assignedBy: "pm1",
      },
    );

    expect(list).toEqual([
      {
        vendorId: "o1",
        vendor: "Org One",
        activityCode: "AMC",
        users: [
          {
            uuid: "u1",
            name: "Asha",
            emailId: "asha@x.in",
            assignedTo: "u1",
            assignedBy: "pm1",
            projectId: "p1",
            activityId: "AMC",
            activityCode: "AMC",
            pocNumber: "PO-1",
            organizationId: "o1",
            organizationName: "Org One",
            role: { code: "AMC_FIELD_STAFF", name: "Field Staff" },
            roles: [{ code: "AMC_FIELD_STAFF", name: "Field Staff" }],
          },
        ],
      },
      expect.objectContaining({
        vendorId: "o2",
        vendor: "o2",
        users: [
          expect.objectContaining({
            uuid: "u2",
            pocNumber: "PO-1",
            role: { code: "AMC_SUPERVISOR", name: "AMC_SUPERVISOR" },
          }),
        ],
      }),
    ]);
  });
});

describe("buildAmcTemplateRequest", () => {
  it("sends the AMC's places with the project's district of each block, and the users", () => {
    const request = buildAmcTemplateRequest(
      "p1",
      { districtCodes: ["D1"], blockCodes: ["B1"] },
      {
        state: { code: "KA" },
        districts: [{ code: "D1" }, { code: "D2" }],
        blocks: [{ code: "B1", districtCode: "D1" }],
      },
      (code) => `name:${code}`,
      [],
    );

    expect(request).toEqual({
      boundary_data: {
        boundaryCode: "India",
        type: "country",
        name: "India",
        tenantId: "in",
        children: [
          {
            boundaryCode: "KA",
            type: "state",
            name: "name:KA",
            children: [
              {
                boundaryCode: "D1",
                type: "district",
                name: "name:D1",
                children: [{ boundaryCode: "B1", type: "block", name: "name:B1" }],
              },
            ],
          },
        ],
      },
      project_id: "p1",
      user_info_list: [],
    });
  });
});
