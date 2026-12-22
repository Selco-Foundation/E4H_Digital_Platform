import { translateOr, type AuthUser, type BoundaryHierarchy } from "@/shared";
import {
  CREATE_WORKFLOW_ACTIONS,
  HF_CHANNEL,
  HF_INSTALLATION_OBSERVATIONS,
  HF_SUPPORT_COMPONENT,
  INSTALLATION_COMPONENTS,
  OPEN_TICKET_STATUSES,
  RMS_CHANNEL,
  THEFT_COMPONENT,
} from "../constants/create-ticket";
import { INCIDENT_BUSINESS_SERVICE } from "../constants/inbox";
import type { VerificationDocument } from "../types/create-incident";
import type { InboxSearchResponse } from "../types/inbox";
import type { ComplainantFacilityResponse } from "../services/complainant-facility";
import type { IncidentFilterInput } from "./inbox-filters";

/** Raise a Ticket's pure rules, ported from micro-ui's CreateComplaint page. */

/** An open ticket that matches the one being raised. */
export interface ExistingTicket {
  ticketId: string;
  ticketTenantId: string;
}

export interface ChoiceOption {
  value: string;
  label: string;
}

type Translate = (key: string) => string;

interface ServiceDef {
  deprecated?: boolean;
  menuPath?: string;
  serviceCode?: string;
  /** "HF" for the issues facility users report; CRM's have "CRM" or none; "RMS" for rms-service only. */
  channel?: string;
  /** Display order of an HF issue under its component. */
  order?: number;
  /** The Incident.Component an HF issue belongs to; its menuPath is the issue type shared with CRM. */
  componentCode?: string;
}

interface ComponentRow {
  code?: string;
  name?: string;
  order?: number;
  active?: boolean;
}

/**
 * The ServiceDefs meant for whoever is raising the ticket: facility users get the HF ones (componentCode =
 * component, serviceCode = observation), everyone else the CRM ones, so neither sees the other's copy
 * of an issue ("Damaged" twice). Codes only rms-service raises (channel RMS) are in neither list.
 */
export function serviceDefsForReporter(serviceDefs: unknown[] | undefined, facilityUser: boolean): ServiceDef[] {
  return ((serviceDefs ?? []) as ServiceDef[]).filter((def) =>
    facilityUser ? def.channel === HF_CHANNEL : def.channel !== HF_CHANNEL && def.channel !== RMS_CHANNEL,
  );
}

const byLabel = (a: ChoiceOption, b: ChoiceOption) => a.label.localeCompare(b.label);

/** Sorted by label, with the catch-all option (if any) moved to the end, as micro-ui lists them. */
function sortWithLast(options: ChoiceOption[], lastValue: string): ChoiceOption[] {
  const sorted = [...options].sort(byLabel);
  const last = sorted.filter((option) => option.value === lastValue);
  return [...sorted.filter((option) => option.value !== lastValue), ...last];
}

const serviceDefLabel = (code: string, t: Translate) =>
  translateOr(t, `SERVICEDEFS.${code.toUpperCase()}`, code);

/** Components: one per active menu path of the Incident ServiceDefs, "Others" last. */
export function toComponentOptions(serviceDefs: unknown[] | undefined, t: Translate): ChoiceOption[] {
  const menuPaths = new Set<string>();
  for (const def of (serviceDefs ?? []) as ServiceDef[]) {
    if (!def.deprecated && def.menuPath) {
      menuPaths.add(def.menuPath);
    }
  }
  return sortWithLast(
    [...menuPaths].map((menuPath) => ({ value: menuPath, label: serviceDefLabel(menuPath, t) })),
    "Others",
  );
}

/** Observations: the active service codes under the component, "Other" last. */
export function toObservationOptions(
  serviceDefs: unknown[] | undefined,
  component: string | undefined,
  t: Translate,
): ChoiceOption[] {
  if (!component) {
    return [];
  }
  if (component === "Others") {
    return [{ value: "Others", label: serviceDefLabel("Others", t) }];
  }
  const defs = ((serviceDefs ?? []) as ServiceDef[]).filter(
    (def) => !def.deprecated && def.menuPath === component && def.serviceCode,
  );
  const toOption = (def: ServiceDef) => ({ value: def.serviceCode!, label: serviceDefLabel(def.serviceCode!, t) });
  // HF issues come with their order (their "Other Issue" already last); the rest sort by name.
  if (defs.length && defs.every((def) => typeof def.order === "number")) {
    return [...defs].sort((a, b) => a.order! - b.order!).map(toOption);
  }
  return sortWithLast(defs.map(toOption), "Other");
}

/**
 * Facility users' components: the active Incident.Component rows with at least one HF observation,
 * in the master's order, labelled INCIDENT_COMPONENT_<CODE> (their own keys, apart from the
 * SERVICEDEFS.<MENUPATH> issue types CRM shares), or the row's name until that key is seeded.
 */
export function toFacilityComponentOptions(
  rows: unknown[] | undefined,
  serviceDefs: ServiceDef[],
  t: Translate,
): ChoiceOption[] {
  const offered = new Set(
    serviceDefs.flatMap((def) => (!def.deprecated && def.componentCode && def.serviceCode ? [def.componentCode] : [])),
  );
  return ((rows ?? []) as ComponentRow[])
    .filter((row) => row.active && row.code && offered.has(row.code))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((row) => ({
      value: row.code!,
      label: translateOr(t, `INCIDENT_COMPONENT_${row.code!.toUpperCase()}`, row.name || row.code!),
    }));
}

/** Facility users' observations: the active HF ServiceDefs of the component, in their order. */
export function toFacilityObservationOptions(
  serviceDefs: ServiceDef[],
  component: string | undefined,
  t: Translate,
): ChoiceOption[] {
  if (!component) {
    return [];
  }
  return serviceDefs
    .filter((def) => !def.deprecated && def.componentCode === component && def.serviceCode)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    .map((def) => ({ value: def.serviceCode!, label: serviceDefLabel(def.serviceCode!, t) }));
}

/** The issue type a facility user's observation is raised under: its ServiceDef's menuPath. */
export function issueTypeOf(serviceDefs: ServiceDef[], observation: string | undefined): string | undefined {
  return observation ? serviceDefs.find((def) => def.serviceCode === observation)?.menuPath : undefined;
}

/** "Is your solar system working right now?": the active SystemFunctionality rows. */
const WORKING_ORDER = ["FUNCTIONAL", "NON_FUNCTIONAL"];

function workingRank(code: string): number {
  const rank = WORKING_ORDER.indexOf(code);
  return rank === -1 ? WORKING_ORDER.length : rank;
}

export function toWorkingOptions(rows: unknown[] | undefined, t: Translate): ChoiceOption[] {
  return ((rows ?? []) as Array<{ code?: unknown; name?: string; active?: boolean }>)
    .filter((row) => row.active && row.code != null && row.code !== "")
    .map((row) => {
      const code = String(row.code);
      const name = row.name || code;
      return { value: code, label: translateOr(t, name, name) };
    })
    // "Yes" before "No", as in the Figma; anything else after them, alphabetically.
    .sort((a, b) => workingRank(a.value) - workingRank(b.value) || byLabel(a, b));
}

/** CRM's Uninstall and Reinstall come with their observation and "working" answer already decided. */
export function installationPreset(component: string | undefined) {
  return component ? INSTALLATION_COMPONENTS[component.toUpperCase()] : undefined;
}

/** A facility user's uninstall / reinstall request comes with its "working" answer already decided. */
export function hfInstallationWorking(observation: string | undefined): string | undefined {
  return observation ? HF_INSTALLATION_OBSERVATIONS[observation] : undefined;
}

export function needsFirUpload(component: string | undefined): boolean {
  return component?.toUpperCase() === THEFT_COMPONENT;
}

export interface FacilityChoice {
  /** The facility's boundary code: what a ticket is raised against. */
  code: string;
  status?: string | null;
  blockCode?: string;
  districtCode?: string;
}

/** The caller's facilities, each placed under its block and district from the boundary tree. */
export function toFacilityChoices(
  response: ComplainantFacilityResponse | undefined,
  boundaries: BoundaryHierarchy | undefined,
): FacilityChoice[] {
  const parentOf = new Map<string, string>();
  for (const node of [...(boundaries?.facilities ?? []), ...(boundaries?.blocks ?? [])]) {
    parentOf.set(node.code, node.parentCode);
  }
  const seen = new Set<string>();
  const choices: FacilityChoice[] = [];
  for (const facility of response?.facilities ?? []) {
    const code = facility.boundaryCode;
    if (!code || seen.has(code)) {
      continue;
    }
    seen.add(code);
    const blockCode = parentOf.get(code);
    choices.push({
      code,
      status: facility.facility_status,
      blockCode,
      districtCode: blockCode ? parentOf.get(blockCode) : undefined,
    });
  }
  return choices;
}

const boundaryOptions = (codes: Iterable<string>, t: Translate) =>
  [...new Set(codes)]
    .map((code) => ({ value: code, label: translateOr(t, `Boundary_${code}`, code) }))
    .sort(byLabel);

/**
 * District, block and facility menus, built only from districts and blocks that hold one of the
 * caller's facilities, so no pick leads to an empty list.
 */
export function toLocationOptions(
  facilities: FacilityChoice[],
  district: string | undefined,
  block: string | undefined,
  t: Translate,
) {
  return {
    districts: boundaryOptions(
      facilities.flatMap((facility) => (facility.districtCode ? [facility.districtCode] : [])),
      t,
    ),
    blocks: district
      ? boundaryOptions(
          facilities.flatMap((facility) =>
            facility.districtCode === district && facility.blockCode ? [facility.blockCode] : [],
          ),
          t,
        )
      : [],
    facilities: block
      ? boundaryOptions(
          facilities.filter((facility) => facility.blockCode === block).map((facility) => facility.code),
          t,
        )
      : [],
  };
}

/**
 * The open tickets that make this one a duplicate: for CRM, the same facility, issue type and
 * observation; for a facility user, the same facility and issue type whatever the observation (the
 * backend refuses those), and none for Additional Support (`facilityComponent`, the Incident.Component
 * they picked). Undefined when nothing is to be checked.
 */
export function buildDuplicateCheckFilters(
  facility: string,
  issueType: string,
  observation: string,
  facilityUser = false,
  facilityComponent?: string,
): IncidentFilterInput | undefined {
  if (facilityUser && facilityComponent === HF_SUPPORT_COMPONENT) {
    return undefined;
  }
  return {
    limit: 100,
    offset: 0,
    services: [INCIDENT_BUSINESS_SERVICE],
    sortOrder: "DESC",
    facility,
    incidentType: issueType,
    ...(facilityUser ? {} : { incidentSubType: observation }),
    applicationStatus: OPEN_TICKET_STATUSES.join(","),
  };
}

export function toExistingTickets(
  response: InboxSearchResponse | undefined,
  fallbackTenantId: string,
): ExistingTicket[] {
  return (response?.items ?? []).flatMap((item) => {
    const incident = item.businessObject?.incident;
    return incident?.incidentId
      ? [{ ticketId: incident.incidentId, ticketTenantId: incident.tenantId ?? fallbackTenantId }]
      : [];
  });
}

export interface RaiseTicketInput {
  tenantId: string;
  user: AuthUser;
  /** English names, as micro-ui sends them. */
  districtName: string;
  blockName: string;
  facility: string;
  /** The issue type (ServiceDefs menuPath); for a facility user, their observation's. */
  component: string;
  observation: string;
  working: string;
  comments: string;
  documents: VerificationDocument[];
}

/** The `_create` body micro-ui's Complaint.create sends. */
export function buildRaiseTicketPayload(input: RaiseTicketInput) {
  const action = CREATE_WORKFLOW_ACTIONS[input.component.trim().toUpperCase()] ?? "APPLY";
  return {
    incident: {
      tenantId: input.tenantId,
      district: input.districtName,
      block: input.blockName,
      incidentType: input.component,
      incidentSubType: input.observation,
      systemFunctional: input.working,
      boundaryCode: input.facility,
      comments: input.comments,
      additionalDetail: {
        fileStoreId: input.documents,
        reopenreason: [],
        rejectReason: [],
        sendBackReason: [],
      },
      source: "web",
      reporter: { uuid: input.user.uuid, tenantId: input.user.tenantId },
    },
    workflow: {
      action,
      verificationDocuments: input.documents.map((document) => {
        const type = document.documentType.toLowerCase();
        if (type.startsWith("video")) return { ...document, documentType: "VIDEO" };
        if (type.startsWith("image")) return { ...document, documentType: "PHOTO" };
        return document;
      }),
    },
  };
}
