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

/**
 * Status filter options, in display order, each named in full by its CS_COMMON_ label. One option
 * can cover several workflow statuses. micro-ui's list, plus RMS Device and both Out of Scope steps,
 * which it only showed once a ticket was in them.
 */
export const INBOX_STATUS_GROUPS: ReadonlyArray<{ code: string; statuses: readonly string[] }> = [
  {
    code: "PENDINGFORASSIGNMENT",
    statuses: ["PENDINGFORASSIGNMENT", "PENDINGFORASSIGNMENT_THEFT", "PENDINGFORASSIGNMENT_RMS_DEVICE"],
  },
  {
    code: "PENDINGRESOLUTION",
    statuses: [
      "PENDINGRESOLUTION",
      "PENDING_REVISION",
      "RMS_DEVICE_PENDINGRESOLUTION",
      "PENDING_RESOLUTION_SENT_BACK",
      "PENDING_REVISION_ROUND_2",
      "PENDING_REVISION_ROUND_3",
    ],
  },
  { code: "RESOLVED", statuses: ["RESOLVED"] },
  { code: "CLOSEDAFTERRESOLUTION", statuses: ["CLOSEDAFTERRESOLUTION"] },
  { code: "REJECTED", statuses: ["REJECTED", "RMS_DEVICE_REJECTED"] },
  { code: "CLOSEDAFTERREJECTION", statuses: ["CLOSEDAFTERREJECTION"] },
  { code: "PENDING_ASSIGNMENT_SPARE_PART_NEEDED", statuses: ["PENDING_ASSIGNMENT_SPARE_PART_NEEDED"] },
  { code: "PENDING_ASSIGNMENT_OUT_OF_WARRANTY", statuses: ["PENDING_ASSIGNMENT_OUT_OF_WARRANTY"] },
  { code: "OUT_OF_WARRANTY_ON_HOLD", statuses: ["OUT_OF_WARRANTY_ON_HOLD"] },
  { code: "PENDING_RESOLUTION_SPARE_PART_NEEDED", statuses: ["PENDING_RESOLUTION_SPARE_PART_NEEDED"] },
  { code: "PENDING_RESOLUTION_OUT_OF_WARRANTY", statuses: ["PENDING_RESOLUTION_OUT_OF_WARRANTY"] },
  {
    code: "OUT_OF_WARRANTY_PENDING_TECH_POC",
    statuses: [
      "OUT_OF_WARRANTY_PENDING_TECH_POC",
      "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2",
      "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_3",
      "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4",
    ],
  },
  {
    code: "PENDING_UPDATED_QUOTATION",
    statuses: ["PENDING_UPDATED_QUOTATION", "PENDING_UPDATED_QUOTATION_ROUND_2", "PENDING_UPDATED_QUOTATION_ROUND_3"],
  },
  {
    code: "PENDING_SPOC_QUOTATION_REVIEW",
    statuses: [
      "PENDING_SPOC_QUOTATION_REVIEW",
      "PENDING_SPOC_QUOTATION_REVIEW_ROUND_2",
      "PENDING_SPOC_QUOTATION_REVIEW_ROUND_3",
    ],
  },
  { code: "RMS_DEVICE_PENDING_TECH_POC", statuses: ["RMS_DEVICE_PENDING_TECH_POC"] },
  { code: "OUT_OF_SCOPE", statuses: ["OUT_OF_SCOPE"] },
  { code: "PENDING_RESOLUTION_OUT_OF_SCOPE", statuses: ["PENDING_RESOLUTION_OUT_OF_SCOPE"] },
];

/** Statuses with no running SLA clock (closed, or on hold): the SLA column shows "-". */
export const NO_SLA_STATUSES = [
  "RESOLVED",
  "CLOSEDAFTERRESOLUTION",
  "REJECTED",
  "CLOSEDAFTERREJECTION",
  "OUT_OF_WARRANTY_ON_HOLD",
  "RMS_DEVICE_REJECTED",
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
  OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_3: "COMPLAINT_FACILITATOR_2",
  OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4: "COMPLAINT_FACILITATOR_2",
  PENDING_SPOC_QUOTATION_REVIEW: "COMPLAINT_FACILITATOR_1",
  PENDING_SPOC_QUOTATION_REVIEW_ROUND_2: "COMPLAINT_FACILITATOR_1",
  PENDING_SPOC_QUOTATION_REVIEW_ROUND_3: "COMPLAINT_FACILITATOR_1",
  OUT_OF_SCOPE: "COMPLAINT_FACILITATOR_1",
  PENDING_ASSIGNMENT_SPARE_PART_NEEDED: "COMPLAINT_FACILITATOR_2",
};
