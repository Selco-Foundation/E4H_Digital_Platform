/**
 * E4H inbox constants, ported from micro-ui so the sem-ui inbox behaves the same:
 * - business service: libraries/src/hooks/pgr/useInboxData.js
 * - status groups:    modules/im/src/components/inbox/Filter.js (orderedStatuses)
 * - SLA rules:        libraries/src/hooks/pgr/useInboxData.js (combineResponses)
 * - default view:     modules/im/src/constants/Inbox.js
 */

/** Workflow business service and inbox module of E4H tickets. */
export const INCIDENT_BUSINESS_SERVICE = "Incident";

/**
 * Who raised a ticket, as im-services sets `incident.reporterType` on create: HCR for a facility
 * user, CRM for a COMPLAINT_ASSESSOR, RMS for an RMS device. Facility users' inbox tabs filter on it.
 */
export const REPORTER_TYPES = ["HCR", "CRM", "RMS"] as const;
export type ReporterType = (typeof REPORTER_TYPES)[number];

/**
 * Roles with work of their own in the inbox. Decides only whether the "Assigned to me" tab is the
 * default; what "assigned to me" means per role is decided by the backend.
 */
export const ROLES_WITH_OWN_INBOX_WORK = [
  "COMPLAINT_FACILITATOR_1", // State SPOC
  "COMPLAINT_FACILITATOR_2", // Tech POC
  "COMPLAINT_ASSESSOR", // CRM
  "COMPLAINT_RESOLVER", // vendor
] as const;

/** Status filter options, in display order. One option can cover several workflow statuses. */
export const INBOX_STATUS_GROUPS: ReadonlyArray<{
  code: string;
  statuses: readonly string[];
  /** The option's own label, for a group that isn't named after one of its statuses. */
  label?: { key: string; fallback: string };
}> = [
  {
    code: "PENDINGFORASSIGNMENT",
    statuses: ["PENDINGFORASSIGNMENT", "PENDINGFORASSIGNMENT_THEFT", "PENDINGFORASSIGNMENT_RMS_DEVICE"],
  },
  {
    code: "PENDINGRESOLUTION",
    statuses: ["PENDINGRESOLUTION", "PENDING_REVISION", "RMS_DEVICE_PENDINGRESOLUTION"],
  },
  { code: "RESOLVED", statuses: ["RESOLVED"] },
  { code: "CLOSEDAFTERRESOLUTION", statuses: ["CLOSEDAFTERRESOLUTION"] },
  { code: "REJECTED", statuses: ["REJECTED"] },
  { code: "CLOSEDAFTERREJECTION", statuses: ["CLOSEDAFTERREJECTION"] },
  // Every step of a path as one short option, so the phone filter stays compact.
  {
    code: "OUT_OF_WARRANTY",
    statuses: [
      "PENDING_ASSIGNMENT_OUT_OF_WARRANTY",
      "OUT_OF_WARRANTY_PENDING_TECH_POC",
      "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2",
      "OUT_OF_WARRANTY_ON_HOLD",
      "PENDING_RESOLUTION_OUT_OF_WARRANTY",
    ],
    label: { key: "IM_STATUS_GROUP_OUT_OF_WARRANTY", fallback: "Out of warranty" },
  },
  {
    code: "OUT_OF_SCOPE",
    statuses: ["OUT_OF_SCOPE", "PENDING_RESOLUTION_OUT_OF_SCOPE"],
    label: { key: "IM_STATUS_GROUP_OUT_OF_SCOPE", fallback: "Out of scope" },
  },
  {
    code: "SPARE_PART_CHANGE",
    statuses: ["PENDING_ASSIGNMENT_SPARE_PART_NEEDED", "PENDING_RESOLUTION_SPARE_PART_NEEDED"],
    label: { key: "IM_STATUS_GROUP_SPARE_PART_CHANGE", fallback: "Spare part change" },
  },
  // RMS device tickets waiting on the Tech POC; the other RMS steps sit with Pending For Assignment
  // and Pending Resolution, as in micro-ui.
  {
    code: "RMS_DEVICE",
    statuses: ["RMS_DEVICE_PENDING_TECH_POC"],
    label: { key: "IM_STATUS_GROUP_RMS_DEVICE", fallback: "RMS device" },
  },
];

/** Statuses with no running SLA clock (closed, or on hold): the SLA column shows "-". */
export const NO_SLA_STATUSES = [
  "RESOLVED",
  "CLOSEDAFTERRESOLUTION",
  "REJECTED",
  "CLOSEDAFTERREJECTION",
  "OUT_OF_WARRANTY_ON_HOLD",
] as const;

/** For an unassigned ticket, the role whose SLA it is in each status. */
export const UNASSIGNED_STATUS_ROLE: Record<string, string> = {
  PENDINGFORASSIGNMENT: "COMPLAINT_ASSESSOR",
  PENDINGFORASSIGNMENT_THEFT: "COMPLAINT_ASSESSOR",
  PENDINGFORASSIGNMENT_RMS_DEVICE: "COMPLAINT_ASSESSOR",
  RMS_DEVICE_PENDING_TECH_POC: "COMPLAINT_FACILITATOR_2",
  PENDING_ASSIGNMENT_OUT_OF_WARRANTY: "COMPLAINT_FACILITATOR_1",
  OUT_OF_WARRANTY_PENDING_TECH_POC: "COMPLAINT_FACILITATOR_2",
  OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2: "COMPLAINT_FACILITATOR_2",
  OUT_OF_SCOPE: "COMPLAINT_FACILITATOR_1",
  PENDING_ASSIGNMENT_SPARE_PART_NEEDED: "COMPLAINT_FACILITATOR_2",
};
