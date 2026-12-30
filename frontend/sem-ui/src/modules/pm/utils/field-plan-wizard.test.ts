import { describe, expect, it } from "vitest";
import type { ActivityMaster, AssignableUser, AssignmentRow, FieldPlan, IccRow } from "../types/field-plan";
import {
  assignmentSignature,
  buildAssignmentChanges,
  buildCreateFieldPlanRequest,
  buildFieldPlanTemplateRequest,
  buildIccReportItem,
  buildIccRows,
  buildScheduleFieldPlanRequest,
  buildUpdateFieldPlanRequest,
  capacityLabel,
  emptyAssignmentRow,
  hasEveryRole,
  hasFieldPlanDetailsChanges,
  iccRowFileName,
  iccUploadErrorMessage,
  isDraftFieldPlan,
  isFieldPlanDetailsComplete,
  isIccRowComplete,
  lockedFieldPlanCodes,
  normalizeCapacity,
  pickIccTemplate,
  projectBoundaryHierarchy,
  removeAssignmentRow,
  toAssignableUsers,
  toAssignmentRows,
  toFieldPlanDetailsForm,
  updateAssignmentRow,
  usersForRow,
  validateAssignments,
} from "./field-plan-wizard";
import { toEpoch } from "./project-wizard";

const plan: FieldPlan = {
  id: "fp1",
  name: "FP-1",
  status: "DRAFT",
  startDate: toEpoch("2026-02-01"),
  endDate: toEpoch("2026-03-01"),
  geographyDetails: { state: "KA", districts: ["D1"], blocks: ["B1"] },
  activities: [{ code: "INS", name: "Installation" }],
  auditDetails: { createdBy: "x" },
};

const activities: ActivityMaster[] = [
  { code: "INS", name: "Installation", roles: [{ code: "SUP", name: "Supervisor" }, { code: "TECH", name: "Technician" }] },
];

const form = {
  districtCodes: ["D1"],
  blockCodes: ["B1"],
  startDate: "2026-02-01",
  endDate: "2026-03-01",
  activityCodes: ["INS"],
};

describe("field plan status", () => {
  it("treats a plan without a status as a draft", () => {
    expect(isDraftFieldPlan({ id: "x" })).toBe(true);
    expect(isDraftFieldPlan(plan)).toBe(true);
    expect(isDraftFieldPlan({ ...plan, status: "SCHEDULED" })).toBe(false);
  });

  it("locks a scheduled plan's places and activities only", () => {
    expect(lockedFieldPlanCodes(plan).size).toBe(0);
    expect([...lockedFieldPlanCodes({ ...plan, status: "SCHEDULED" })].sort()).toEqual(["B1", "D1", "INS"]);
  });
});

describe("field plan details", () => {
  it("reads the stored plan into the form", () => {
    expect(toFieldPlanDetailsForm(plan)).toEqual(form);
  });

  it("needs places, an activity and ordered dates", () => {
    expect(isFieldPlanDetailsComplete(form)).toBe(true);
    expect(isFieldPlanDetailsComplete({ ...form, activityCodes: [] })).toBe(false);
    expect(isFieldPlanDetailsComplete({ ...form, startDate: "2026-04-01" })).toBe(false);
  });

  it("sees changes against the stored plan, whatever the code order", () => {
    expect(hasFieldPlanDetailsChanges(null, form)).toBe(true);
    expect(hasFieldPlanDetailsChanges(plan, form)).toBe(false);
    expect(hasFieldPlanDetailsChanges(plan, { ...form, blockCodes: ["B1", "B2"] })).toBe(true);
  });

  it("builds the project's places as a tree, falling back to the state for a district's parent", () => {
    expect(
      projectBoundaryHierarchy({
        state: { code: "KA" },
        districts: [{ code: "D1" }],
        blocks: [{ code: "B1", districtCode: "D1" }],
      }),
    ).toEqual({
      states: [{ code: "KA", parentCode: "" }],
      districts: [{ code: "D1", parentCode: "KA" }],
      blocks: [{ code: "B1", parentCode: "D1" }],
    });
  });
});

describe("field plan requests", () => {
  it("creates a plan with codes and the activities' names", () => {
    expect(buildCreateFieldPlanRequest(form, "p1", "KA", activities, "in")).toEqual({
      FieldPlans: [
        {
          tenantId: "in",
          projectId: "p1",
          startDate: toEpoch("2026-02-01"),
          endDate: toEpoch("2026-03-01"),
          geographyDetails: { state: "KA", districts: ["D1"], blocks: ["B1"] },
          activities: [{ code: "INS", name: "Installation" }],
        },
      ],
      apiOperation: "CREATE",
    });
  });

  it("updates the stored plan whole, stretching the project's dates", () => {
    const request = buildUpdateFieldPlanRequest(plan, { ...form, endDate: "2026-04-01" }, "KA", activities);
    expect(request.apiOperation).toBe("UPDATE");
    expect(request.isCascadingProjectDateUpdate).toBe(true);
    expect(request.FieldPlans[0]).toMatchObject({ id: "fp1", auditDetails: { createdBy: "x" }, endDate: toEpoch("2026-04-01") });
  });

  it("schedules the plan as stored", () => {
    expect(buildScheduleFieldPlanRequest(plan).FieldPlans[0]).toEqual({ ...plan, status: "SCHEDULED" });
  });

  it("asks for the plan's facility template with the project's places the plan covers", () => {
    const request = buildFieldPlanTemplateRequest(
      "p1",
      plan,
      {
        state: { code: "KA" },
        districts: [{ code: "D1" }, { code: "D2" }],
        blocks: [{ code: "B1", districtCode: "D1" }, { code: "B2", districtCode: "D2" }],
      },
      (code) => `name-${code}`,
    );
    expect(request.fieldplan_id).toBe("fp1");
    expect(request.project_id).toBe("p1");
    expect(request.boundary_data.children?.[0]).toEqual({
      boundaryCode: "KA",
      type: "state",
      name: "name-KA",
      children: [
        {
          boundaryCode: "D1",
          type: "district",
          name: "name-D1",
          children: [{ boundaryCode: "B1", type: "block", name: "name-B1" }],
        },
      ],
    });
  });
});

describe("ICC rows", () => {
  const systemTypes = [{ code: "SPV_STANDALONE", name: "Standalone SPV" }];

  it("normalizes and labels capacities", () => {
    expect(normalizeCapacity("3.0 kWp")).toBe("3");
    expect(capacityLabel("3")).toBe("3 kWp");
    expect(capacityLabel("3 kWp")).toBe("3 kWp");
  });

  it("makes one row per system, a rectification row after its regular one, with its saved template", () => {
    const rows = buildIccRows(
      [
        { systemType: "SPV_STANDALONE", totalSystemCapacity: "3", rectificationSite: true },
        { systemType: "Other", totalSystemCapacity: "5" },
        { systemType: "SPV_STANDALONE", totalSystemCapacity: "3", rectificationSite: false },
        { systemType: "SPV_STANDALONE", totalSystemCapacity: "3.0" },
      ],
      [{ id: "t1", systemType: "SPV_STANDALONE", totalCapacity: "3", rectificationSite: false, fileStoreId: "f1" }],
      systemTypes,
    );

    expect(rows.map((row) => [row.systemTypeName, row.capacity, row.isRectification])).toEqual([
      ["Standalone SPV", "3", false],
      ["Standalone SPV", "3", true],
      ["Other", "5", false],
    ]);
    expect(rows[0].template?.id).toBe("t1");
    expect(rows[1].template).toBeUndefined();
  });

  it("falls back to the saved templates when the plan has no facilities on record", () => {
    const rows = buildIccRows([], [{ id: "t1", systemType: "SPV_STANDALONE", totalCapacity: "3" }], systemTypes);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ systemTypeCode: "SPV_STANDALONE", capacity: "3" });
  });

  const row: IccRow = {
    key: "k",
    systemTypeCode: "SPV_STANDALONE",
    systemTypeName: "Standalone SPV",
    capacity: "3",
    isRectification: false,
  };

  it("needs a file on every regular row, saved or uploaded now", () => {
    expect(isIccRowComplete(row, undefined)).toBe(false);
    expect(isIccRowComplete({ ...row, isRectification: true }, undefined)).toBe(true);
    expect(isIccRowComplete({ ...row, template: { id: "t1" } }, undefined)).toBe(true);
    expect(isIccRowComplete({ ...row, template: { id: "t1" } }, { fileName: null })).toBe(false);
    expect(iccRowFileName({ ...row, template: { id: "t1" } }, undefined)).toBe("Standalone_SPV_3.xlsx");
    expect(iccRowFileName(row, { fileName: "mine.xlsx" })).toBe("mine.xlsx");
  });

  it("sends the saved template's id to replace it", () => {
    expect(buildIccReportItem({ ...row, capacity: "3 kWp", template: { id: "t1" } }, "fp1", "in")).toEqual({
      id: "t1",
      systemType: "SPV_STANDALONE",
      totalSystemCapacity: "3",
      rectificationSite: false,
      fieldPlanId: "fp1",
      tenantId: "in",
    });
  });

  it("picks the blank template of the row's capacity, else any of its type", () => {
    const templates = [
      { fileStoreId: "a", systemType: "SPV_STANDALONE", totalSystemCapacity: "5" },
      { fileStoreId: "b", systemType: "SPV_STANDALONE", totalSystemCapacity: "3" },
    ];
    expect(pickIccTemplate(templates, row)?.fileStoreId).toBe("b");
    expect(pickIccTemplate(templates.slice(0, 1), row)?.fileStoreId).toBe("a");
    expect(pickIccTemplate([{ systemType: "Other" }], row)).toBeUndefined();
  });
});

describe("iccUploadErrorMessage", () => {
  const refused = (body: unknown) => ({ response: { data: new Blob([JSON.stringify(body)]) } });

  it("reads the usual error bodies", async () => {
    expect(await iccUploadErrorMessage(refused({ detail: "Bad file" }))).toBe("Bad file");
  });

  it("reads a bad request's first item error, else its message", async () => {
    expect(
      await iccUploadErrorMessage(
        refused({ detail: { message: "Invalid items in batch", errors: [{ index: 0, error: "systemType is missing" }] } }),
      ),
    ).toBe("systemType is missing");
    expect(await iccUploadErrorMessage(refused({ detail: { message: "Invalid items in batch" } }))).toBe(
      "Invalid items in batch",
    );
    expect(await iccUploadErrorMessage({ response: { data: new Blob(["not json"]) } })).toBeUndefined();
  });
});

describe("activity assignments", () => {
  const users: AssignableUser[] = toAssignableUsers([
    { organizationId: "o1", user: { uuid: "u1", name: "Asha", emailId: "a@x", roles: [{ code: "SUP" }] } },
    { organizationId: "o1", user: { uuid: "u2", name: "Ravi", emailId: "r@x", roles: [{ code: "TECH" }] } },
    { organizationId: "o2", user: { name: "No uuid" } },
  ]);

  const filled = (overrides: Partial<AssignmentRow> = {}): AssignmentRow => ({
    ...emptyAssignmentRow("INS"),
    startDate: "2026-02-01",
    endDate: "2026-02-10",
    poNumber: "PO1",
    organizationId: "o1",
    roleCode: "SUP",
    userUuid: "u1",
    ...overrides,
  });

  it("keeps only organisation users with a uuid", () => {
    expect(users.map((user) => user.uuid)).toEqual(["u1", "u2"]);
  });

  it("turns stored assignments into rows, oldest first, finding each user's organisation", () => {
    const rows = toAssignmentRows(
      ["INS", "OTHER"],
      [
        { id: "a2", activityCode: "INS", assignedTo: "u2", role: { code: "TECH" }, auditDetails: { createdTime: 2 } },
        { id: "a1", activityCode: "INS", assignedTo: "u1", role: { code: "SUP" }, pocNumber: "PO1", isEmailSent: true, auditDetails: { createdTime: 1 } },
      ],
      users,
    );
    expect(rows.map((row) => [row.key, row.activityCode, row.organizationId, row.roleCode])).toEqual([
      ["a1", "INS", "o1", "SUP"],
      ["a2", "INS", "o1", "TECH"],
      [rows[2].key, "OTHER", "", ""],
    ]);
    expect(rows[0].isEmailSent).toBe(true);
  });

  it("clears the user when the organisation changes or the role is one they don't hold", () => {
    const row = filled();
    expect(updateAssignmentRow(row, "organizationId", "o2", users).userUuid).toBe("");
    expect(updateAssignmentRow(row, "roleCode", "TECH", users).userUuid).toBe("");
    expect(updateAssignmentRow(row, "poNumber", "PO2", users).userUuid).toBe("u1");
  });

  it("lists the users of the row's organisation holding its role", () => {
    expect(usersForRow(filled({ roleCode: "TECH" }), users).map((user) => user.uuid)).toEqual(["u2"]);
    expect(usersForRow(filled({ organizationId: "" }), users)).toEqual([]);
  });

  it("marks a stored row removed, drops a new one, and keeps one row per activity", () => {
    const stored = filled({ key: "a1", saved: { id: "a1" } });
    const fresh = filled();
    expect(removeAssignmentRow([stored, fresh], "a1")[0].removed).toBe(true);
    expect(removeAssignmentRow([stored, fresh], fresh.key)).toEqual([stored]);
    const afterLast = removeAssignmentRow([fresh], fresh.key);
    expect(afterLast).toHaveLength(1);
    expect(afterLast[0].key).not.toBe(fresh.key);
  });

  it("flags the missing fields of started rows only", () => {
    const partial = filled({ poNumber: "", userUuid: "" });
    const result = validateAssignments([partial, emptyAssignmentRow("INS")]);
    expect(result.errors).toEqual({ [partial.key]: { poNumber: true, userUuid: true } });
    expect(result.hasErrors).toBe(true);
    expect(validateAssignments([emptyAssignmentRow("INS")]).allBlank).toBe(true);
  });

  it("needs every role of each activity given to someone", () => {
    expect(hasEveryRole([filled()], ["INS"], activities)).toBe(false);
    expect(hasEveryRole([filled(), filled({ roleCode: "TECH", userUuid: "u2" })], ["INS"], activities)).toBe(true);
    expect(hasEveryRole([filled(), filled({ roleCode: "TECH", removed: true })], ["INS"], activities)).toBe(false);
  });

  it("splits the rows into assignments to create, update and remove", () => {
    const saved = { id: "a1", activityId: "act-1", activityCode: "INS", auditDetails: { createdTime: 1 } };
    const changes = buildAssignmentChanges(
      [
        filled(),
        filled({ key: "a1", saved, roleCode: "TECH", userUuid: "u2" }),
        filled({ key: "a2", saved: { id: "a2", activityId: "act-2" }, removed: true }),
        emptyAssignmentRow("INS"),
      ],
      { fieldPlanId: "fp1", assignedBy: "me", tenantId: "in", activities },
    );
    expect(changes.create).toEqual([
      {
        tenantId: "in",
        assignedTo: "u1",
        assignedBy: "me",
        fieldPlanId: "fp1",
        role: { code: "SUP", name: "Supervisor" },
        activityId: "INS",
        pocNumber: "PO1",
        startDate: toEpoch("2026-02-01"),
        endDate: toEpoch("2026-02-10"),
      },
    ]);
    expect(changes.update[0]).toMatchObject({
      id: "a1",
      activityId: "act-1",
      activityCode: "INS",
      role: { code: "TECH", name: "Technician" },
      auditDetails: { createdTime: 1 },
    });
    expect(changes.remove[0]).toMatchObject({ id: "a2", activityId: "act-2" });
  });

  it("signs only what a save would send", () => {
    const stored = filled({ key: "a1", saved: { id: "a1" } });
    expect(assignmentSignature([stored, emptyAssignmentRow("INS")])).toBe(assignmentSignature([stored]));
    expect(assignmentSignature([{ ...stored, removed: true }])).not.toBe(assignmentSignature([stored]));
  });
});
