import { describe, expect, it } from "vitest";
import type { Project } from "../types/project";
import {
  blobErrorMessage,
  boundaryParents,
  buildCreateProjectRequest,
  buildFacilityTemplateRequest,
  buildGeographyDetails,
  buildUpdateProjectRequest,
  fileNameFromDisposition,
  hasProjectChanges,
  isGeographyComplete,
  isJustificationCodeValid,
  isProjectDetailsComplete,
  isScheduledProject,
  lockedGeographyCodes,
  pruneGeography,
  toEpoch,
  toGeographyForm,
  toProjectDetailsForm,
} from "./project-wizard";

const hierarchy = {
  states: [{ code: "BR", parentCode: "IN" }],
  districts: [
    { code: "PATNA", parentCode: "BR" },
    { code: "GAYA", parentCode: "BR" },
  ],
  blocks: [
    { code: "PATNA_B1", parentCode: "PATNA" },
    { code: "GAYA_B1", parentCode: "GAYA" },
  ],
};

const storedProject: Project = {
  id: "p1",
  name: "PRJ-1",
  tenantId: "in",
  projectType: "Solar",
  startDate: toEpoch("2026-01-05"),
  endDate: toEpoch("2026-12-31"),
  address: { boundaryType: "State", boundary: "BR", tenantId: "in" },
  additionalDetails: {
    justificationCode: "JUS-12345",
    hlsCount: 4,
    geographyDetails: {
      state: { code: "BR", name: "Bihar" },
      districts: [{ code: "PATNA", stateCode: "BR", name: "Boundary_PATNA" }],
      blocks: [{ code: "PATNA_B1", districtCode: "PATNA", stateCode: "BR", name: "Boundary_PATNA_B1" }],
    },
  },
};

const details = { projectType: "Solar", justificationCode: "JUS-12345", startDate: "2026-01-05", endDate: "2026-12-31" };

describe("project wizard validation", () => {
  it("accepts JUS and SFJ codes with five digits and an optional one-digit revision", () => {
    expect(isJustificationCodeValid("JUS-12345")).toBe(true);
    expect(isJustificationCodeValid("SFJ-12345-1")).toBe(true);
    expect(isJustificationCodeValid("JUS-1234")).toBe(false);
    expect(isJustificationCodeValid("JUS-12345-12")).toBe(false);
    expect(isJustificationCodeValid("ABC-12345")).toBe(false);
  });

  it("needs every detail, and a start no later than the end", () => {
    expect(isProjectDetailsComplete(details)).toBe(true);
    expect(isProjectDetailsComplete({ ...details, projectType: "" })).toBe(false);
    expect(isProjectDetailsComplete({ ...details, startDate: "2027-01-01" })).toBe(false);
  });

  it("needs a state, a district and a block", () => {
    expect(isGeographyComplete({ stateCode: "BR", districtCodes: ["PATNA"], blockCodes: ["PATNA_B1"] })).toBe(true);
    expect(isGeographyComplete({ stateCode: "BR", districtCodes: ["PATNA"], blockCodes: [] })).toBe(false);
  });

  it("treats a project without a status, or with DRAFT, as a draft", () => {
    expect(isScheduledProject({ project: storedProject })).toBe(false);
    expect(isScheduledProject({ project: storedProject, status: "DRAFT" })).toBe(false);
    expect(isScheduledProject({ project: storedProject, status: "SCHEDULED" })).toBe(true);
  });
});

describe("reading a stored project into the wizard", () => {
  it("reads the details and the geography codes", () => {
    expect(toProjectDetailsForm(storedProject)).toEqual(details);
    expect(toGeographyForm(storedProject)).toEqual({ stateCode: "BR", districtCodes: ["PATNA"], blockCodes: ["PATNA_B1"] });
  });

  it("locks the stored districts and blocks only once the project is scheduled", () => {
    expect(lockedGeographyCodes({ project: storedProject }).size).toBe(0);
    expect([...lockedGeographyCodes({ project: storedProject, status: "SCHEDULED" })]).toEqual(["PATNA", "PATNA_B1"]);
  });

  it("sees changes in any field, but not in the order of the places", () => {
    const geography = { stateCode: "BR", districtCodes: ["PATNA"], blockCodes: ["PATNA_B1"] };
    expect(hasProjectChanges(storedProject, details, geography)).toBe(false);
    expect(hasProjectChanges(storedProject, { ...details, endDate: "2027-01-31" }, geography)).toBe(true);
    expect(hasProjectChanges(storedProject, details, { ...geography, blockCodes: [] })).toBe(true);
    expect(hasProjectChanges(undefined, details, geography)).toBe(true);
  });
});

describe("cascading geography", () => {
  const parents = boundaryParents(hierarchy);

  it("drops blocks whose district is gone, and districts outside the state", () => {
    expect(
      pruneGeography({ stateCode: "BR", districtCodes: ["PATNA"], blockCodes: ["PATNA_B1", "GAYA_B1"] }, parents),
    ).toEqual({ stateCode: "BR", districtCodes: ["PATNA"], blockCodes: ["PATNA_B1"] });
    expect(pruneGeography({ stateCode: "", districtCodes: ["PATNA"], blockCodes: ["PATNA_B1"] }, parents)).toEqual({
      stateCode: "",
      districtCodes: [],
      blockCodes: [],
    });
  });

  it("knows the parents of stored places the boundary tree leaves out", () => {
    const narrowed = boundaryParents({ states: [], districts: [], blocks: [] }, storedProject.additionalDetails?.geographyDetails);
    expect(narrowed.get("PATNA_B1")).toBe("PATNA");
    expect(narrowed.get("PATNA")).toBe("BR");
  });

  it("keeps a place whose parent is unknown", () => {
    expect(pruneGeography({ stateCode: "BR", districtCodes: ["ELSEWHERE"], blockCodes: [] }, parents).districtCodes).toEqual([
      "ELSEWHERE",
    ]);
  });
});

describe("saving the project", () => {
  const parents = boundaryParents(hierarchy);
  const form = { stateCode: "BR", districtCodes: ["PATNA", "GAYA"], blockCodes: ["PATNA_B1", "GAYA_B1"] };

  it("stores the geography as installation-ui does, keeping stored places as they are", () => {
    const stored = storedProject.additionalDetails?.geographyDetails;
    expect(buildGeographyDetails(form, parents, "Bihar (new)", stored)).toEqual({
      state: { code: "BR", name: "Bihar" },
      districts: [stored?.districts?.[0], { code: "GAYA", stateCode: "BR", name: "Boundary_GAYA" }],
      blocks: [
        stored?.blocks?.[0],
        { code: "GAYA_B1", districtCode: "GAYA", stateCode: "BR", name: "Boundary_GAYA_B1" },
      ],
    });
  });

  it("creates a project with the fields the backend needs and the state as its address", () => {
    const geography = buildGeographyDetails(form, parents, "Bihar");
    const request = buildCreateProjectRequest(details, geography, "in");

    expect(request.apiOperation).toBe("CREATE");
    expect(request.Projects[0]).toEqual({
      projectType: "Solar",
      projectSubType: "PROJECT",
      department: "",
      description: "",
      referenceID: "1",
      parent: "",
      startDate: Date.UTC(2026, 0, 5),
      endDate: Date.UTC(2026, 11, 31),
      additionalDetails: { geographyDetails: geography, justificationCode: "JUS-12345" },
      address: { boundaryType: "State", boundary: "BR", tenantId: "in" },
      tenantId: "in",
    });
  });

  it("updates the stored project, keeping its other details and moving its plans' dates with it", () => {
    const geography = buildGeographyDetails(form, parents, "Bihar", storedProject.additionalDetails?.geographyDetails);
    const request = buildUpdateProjectRequest(storedProject, { ...details, endDate: "2027-03-31" }, geography, "in");

    expect(request).toMatchObject({ apiOperation: "UPDATE", isCascadingProjectDateUpdate: true });
    expect(request.Projects[0]).toMatchObject({
      id: "p1",
      name: "PRJ-1",
      endDate: Date.UTC(2027, 2, 31),
      address: storedProject.address,
      additionalDetails: { hlsCount: 4, geographyDetails: geography, justificationCode: "JUS-12345" },
    });
  });
});

describe("facility data files", () => {
  it("builds the template's boundary tree from the project's places", () => {
    const request = buildFacilityTemplateRequest(
      "p1",
      storedProject.additionalDetails!.geographyDetails!,
      (code) => `name:${code}`,
    );

    expect(request).toEqual({
      project_id: "p1",
      boundary_data: {
        boundaryCode: "India",
        type: "country",
        name: "India",
        tenantId: "in",
        children: [
          {
            boundaryCode: "BR",
            type: "state",
            name: "name:BR",
            children: [
              {
                boundaryCode: "PATNA",
                type: "district",
                name: "name:PATNA",
                children: [{ boundaryCode: "PATNA_B1", type: "block", name: "name:PATNA_B1" }],
              },
            ],
          },
        ],
      },
    });
  });

  it("reads the file name from either form of Content-Disposition", () => {
    expect(fileNameFromDisposition('attachment; filename="facilities.xlsx"', "x")).toBe("facilities.xlsx");
    expect(fileNameFromDisposition("attachment; filename*=UTF-8''health%20facilities.xlsx", "x")).toBe(
      "health facilities.xlsx",
    );
    expect(fileNameFromDisposition(undefined, "download.xlsx")).toBe("download.xlsx");
  });

  it("reads the message out of an error body that came back as a Blob", async () => {
    const body = new Blob([JSON.stringify({ Errors: [{ message: "Missing sheet" }] })], { type: "application/json" });
    await expect(blobErrorMessage({ response: { data: body } })).resolves.toBe("Missing sheet");
    await expect(blobErrorMessage({ response: { data: new Blob(["not json"]) } })).resolves.toBeUndefined();
  });
});
