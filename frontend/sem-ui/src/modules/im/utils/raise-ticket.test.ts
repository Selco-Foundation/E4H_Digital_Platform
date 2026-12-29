import { describe, expect, it } from "vitest";
import {
  buildDuplicateCheckFilters,
  buildRaiseTicketPayload,
  hfInstallationWorking,
  installationPreset,
  needsFirUpload,
  serviceDefsForReporter,
  toComponentOptions,
  toExistingTickets,
  toFacilityChoices,
  toLocationOptions,
  toObservationOptions,
  toWorkingOptions,
} from "./raise-ticket";

/** A translator that knows every key, so labels show which key was asked for. */
const tr = (key: string) => `t:${key}`;

const SERVICE_DEFS = [
  { menuPath: "Inverter", serviceCode: "NotWorking" },
  { menuPath: "Battery", serviceCode: "Other" },
  { menuPath: "Battery", serviceCode: "NotCharging" },
  { menuPath: "Battery", serviceCode: "Leakage", deprecated: true },
  { menuPath: "Others", serviceCode: "Others" },
  { menuPath: "", serviceCode: "Misc" },
];

// Cables as dev MDMS has it: the facility users' (HF) issues beside CRM's own.
const CABLES = [
  { menuPath: "CABLES", serviceCode: "CableCutDamage" },
  { menuPath: "CABLES", serviceCode: "CableLooseDisconnected", channel: "CRM" },
  { menuPath: "CABLES", serviceCode: "LoadWiringIssue" },
  { menuPath: "CABLES", serviceCode: "CABLE_OTHER_ISSUE", channel: "HF", order: 3 },
  { menuPath: "CABLES", serviceCode: "CABLE_DAMAGED", channel: "HF", order: 1 },
  { menuPath: "CABLES", serviceCode: "CABLE_LOOSE_DISCONNECTED", channel: "HF", order: 2 },
  { menuPath: "CABLES", serviceCode: "CableCutRms", channel: "RMS" },
];

describe("serviceDefsForReporter", () => {
  it("gives facility users only the HF issues, in their order", () => {
    const defs = serviceDefsForReporter(CABLES, true);
    expect(toObservationOptions(defs, "CABLES", tr).map((option) => option.value)).toEqual([
      "CABLE_DAMAGED",
      "CABLE_LOOSE_DISCONNECTED",
      "CABLE_OTHER_ISSUE",
    ]);
  });

  it("gives everyone else the issues that aren't HF or rms-service's own", () => {
    const defs = serviceDefsForReporter(CABLES, false);
    expect(toObservationOptions(defs, "CABLES", tr).map((option) => option.value)).toEqual([
      "CableCutDamage",
      "CableLooseDisconnected",
      "LoadWiringIssue",
    ]);
  });
});

describe("toComponentOptions", () => {
  it("lists each active component once, sorted, with Others last", () => {
    expect(toComponentOptions(SERVICE_DEFS, tr).map((option) => option.value)).toEqual([
      "Battery",
      "Inverter",
      "Others",
    ]);
    expect(toComponentOptions(SERVICE_DEFS, tr)[0].label).toBe("t:SERVICEDEFS.BATTERY");
  });
});

describe("toObservationOptions", () => {
  it("lists the component's active observations with Other last", () => {
    expect(toObservationOptions(SERVICE_DEFS, "Battery", tr)).toEqual([
      { value: "NotCharging", label: "t:SERVICEDEFS.NOTCHARGING" },
      { value: "Other", label: "t:SERVICEDEFS.OTHER" },
    ]);
  });

  it("offers only Others for the Others component, and nothing before a component is picked", () => {
    expect(toObservationOptions(SERVICE_DEFS, "Others", tr)).toEqual([
      { value: "Others", label: "t:SERVICEDEFS.OTHERS" },
    ]);
    expect(toObservationOptions(SERVICE_DEFS, undefined, tr)).toEqual([]);
  });
});

describe("toWorkingOptions", () => {
  it("keeps active answers, labelled by their name key, Yes before No", () => {
    expect(
      toWorkingOptions(
        [
          { code: "NON_FUNCTIONAL", name: "No", active: true },
          { code: "FUNCTIONAL", name: "Yes", active: true },
          { code: "PARTLY", name: "Partly", active: false },
        ],
        tr,
      ),
    ).toEqual([
      { value: "FUNCTIONAL", label: "t:Yes" },
      { value: "NON_FUNCTIONAL", label: "t:No" },
    ]);
  });

  it("puts any other answer after Yes and No", () => {
    expect(
      toWorkingOptions(
        [
          { code: "PARTLY", name: "Partly", active: true },
          { code: "NON_FUNCTIONAL", name: "No", active: true },
          { code: "FUNCTIONAL", name: "Yes", active: true },
        ],
        tr,
      ).map((option) => option.value),
    ).toEqual(["FUNCTIONAL", "NON_FUNCTIONAL", "PARTLY"]);
  });
});

describe("installationPreset and needsFirUpload", () => {
  it("fixes the observation and answer for Uninstall and Reinstall only", () => {
    expect(installationPreset("Uninstall")).toEqual({
      observation: "UninstallSolarSystem",
      systemFunctional: "FUNCTIONAL",
    });
    expect(installationPreset("Reinstall")?.systemFunctional).toBe("NON_FUNCTIONAL");
    expect(installationPreset("Battery")).toBeUndefined();
  });

  it("fixes the answer for a facility user's uninstall and reinstall requests only", () => {
    expect(hfInstallationWorking("ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED")).toBe("FUNCTIONAL");
    expect(hfInstallationWorking("ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED")).toBe("NON_FUNCTIONAL");
    expect(hfInstallationWorking("ADDITIONAL_SUPPORT_SHIFTING_REQUIRED")).toBeUndefined();
    expect(hfInstallationWorking(undefined)).toBeUndefined();
  });

  it("asks for an FIR on theft", () => {
    expect(needsFirUpload("Theft")).toBe(true);
    expect(needsFirUpload("Battery")).toBe(false);
  });
});

describe("toFacilityChoices and toLocationOptions", () => {
  const boundaries = {
    blocks: [
      { code: "AURAD", parentCode: "BIDAR" },
      { code: "BHALKI", parentCode: "BIDAR" },
    ],
    facilities: [
      { code: "FAC_1", parentCode: "AURAD" },
      { code: "FAC_2", parentCode: "BHALKI" },
    ],
  };
  const choices = toFacilityChoices(
    {
      facilities: [
        { boundaryCode: "FAC_1", facility_status: "INSTALLED" },
        { boundaryCode: "FAC_2", facility_status: "UNINSTALLED" },
        { boundaryCode: "FAC_2" },
      ],
    },
    boundaries,
  );

  it("places each facility once under its block and district", () => {
    expect(choices).toEqual([
      { code: "FAC_1", status: "INSTALLED", blockCode: "AURAD", districtCode: "BIDAR" },
      { code: "FAC_2", status: "UNINSTALLED", blockCode: "BHALKI", districtCode: "BIDAR" },
    ]);
  });

  it("offers districts, then the district's blocks, then the block's facilities", () => {
    const echo = (key: string) => key;
    expect(toLocationOptions(choices, undefined, undefined, echo)).toEqual({
      districts: [{ value: "BIDAR", label: "BIDAR" }],
      blocks: [],
      facilities: [],
    });
    const picked = toLocationOptions(choices, "BIDAR", "BHALKI", echo);
    expect(picked.blocks.map((option) => option.value)).toEqual(["AURAD", "BHALKI"]);
    expect(picked.facilities).toEqual([{ value: "FAC_2", label: "FAC_2" }]);
  });
});

describe("duplicate check", () => {
  it("searches open Incident tickets for the facility, component and observation", () => {
    const filters = buildDuplicateCheckFilters("FAC_1", "Battery", "NotCharging")!;
    expect(filters).toMatchObject({
      services: ["Incident"],
      facility: "FAC_1",
      incidentType: "Battery",
      incidentSubType: "NotCharging",
      limit: 100,
    });
    expect(filters.applicationStatus?.split(",")).toContain("PENDINGFORASSIGNMENT");
    // SEM 4.0's in-progress states count as open too.
    expect(filters.applicationStatus?.split(",")).toEqual(
      expect.arrayContaining(["PENDING_RESOLUTION_SENT_BACK", "PENDING_SPOC_QUOTATION_REVIEW"]),
    );
    expect(filters.applicationStatus?.split(",")).not.toContain("RESOLVED");
  });

  it("searches a facility user's open tickets of the same issue type, whatever the sub type", () => {
    const filters = buildDuplicateCheckFilters("FAC_1", "BATTERY", "BATTERY_NOT_CHARGING", true)!;
    expect(filters).toMatchObject({ facility: "FAC_1", incidentType: "BATTERY" });
    expect(filters).not.toHaveProperty("incidentSubType");
  });

  it("skips the search for a facility user's Additional Support request", () => {
    expect(
      buildDuplicateCheckFilters("FAC_1", "ADDITIONAL SUPPORT", "ADDITIONAL_SUPPORT_SHIFTING_REQUIRED", true),
    ).toBeUndefined();
    expect(buildDuplicateCheckFilters("FAC_1", "ADDITIONAL SUPPORT", "Other")).toBeDefined();
  });

  it("lists every ticket the search found", () => {
    expect(
      toExistingTickets(
        {
          items: [
            { businessObject: { incident: { incidentId: "KA-1", tenantId: "ka" } } },
            { businessObject: { incident: { incidentId: "KA-2" } } },
            { businessObject: {} },
          ],
          totalCount: 3,
        } as never,
        "fallback",
      ),
    ).toEqual([
      { ticketId: "KA-1", ticketTenantId: "ka" },
      { ticketId: "KA-2", ticketTenantId: "fallback" },
    ]);
  });
});

describe("buildRaiseTicketPayload", () => {
  const base = {
    tenantId: "ka",
    user: { uuid: "u1", tenantId: "ka" },
    districtName: "Bidar",
    blockName: "Aurad",
    facility: "FAC_1",
    component: "Battery",
    observation: "NotCharging",
    working: "NON_FUNCTIONAL",
    comments: "Not charging since Monday",
    documents: [
      { fileStoreId: "img-1", documentUid: "", documentType: "image/png", additionalDetails: {} },
      { fileStoreId: "vid-1", documentUid: "video1", documentType: "video/mp4", additionalDetails: {} },
    ],
  };

  it("builds micro-ui's create body", () => {
    const payload = buildRaiseTicketPayload(base);
    expect(payload.incident).toMatchObject({
      tenantId: "ka",
      district: "Bidar",
      block: "Aurad",
      incidentType: "Battery",
      incidentSubType: "NotCharging",
      systemFunctional: "NON_FUNCTIONAL",
      boundaryCode: "FAC_1",
      comments: "Not charging since Monday",
      source: "web",
      reporter: { uuid: "u1", tenantId: "ka" },
    });
    expect(payload.incident.additionalDetail.fileStoreId).toBe(base.documents);
    expect(payload.workflow.action).toBe("APPLY");
    expect(payload.workflow.verificationDocuments.map((doc) => doc.documentType)).toEqual(["PHOTO", "VIDEO"]);
  });

  it("uses the theft and RMS device workflow actions", () => {
    expect(buildRaiseTicketPayload({ ...base, component: "Theft" }).workflow.action).toBe("APPLY_THEFT");
    expect(buildRaiseTicketPayload({ ...base, component: "RMS Device" }).workflow.action).toBe("APPLY_RMS_DEVICE");
  });
});
