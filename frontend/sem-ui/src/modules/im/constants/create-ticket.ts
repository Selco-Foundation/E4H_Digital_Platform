/**
 * Raise a Ticket rules, ported from micro-ui so sem-ui raises E4H tickets the same way:
 * - modules/im/src/pages/employee/CreateComplaint/index.js
 * - libraries/src/services/elements/Complaint.js (create payload)
 */

/** Open ticket statuses the duplicate check looks for (micro-ui handleDuplicateCheck). */
export const OPEN_TICKET_STATUSES = [
  "PENDINGFORASSIGNMENT",
  "PENDINGFORASSIGNMENT_RMS_DEVICE",
  "PENDINGFORASSIGNMENT_THEFT",
  "RMS_DEVICE_PENDING_TECH_POC",
  "PENDINGRESOLUTION",
  "PENDING_RESOLUTION_SENT_BACK",
  "OUT_OF_SCOPE",
  "OUT_OF_WARRANTY_PENDING_TECH_POC",
  "PENDING_REVISION",
  "PENDING_REVISION_ROUND_2",
  "PENDING_REVISION_ROUND_3",
  "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2",
  "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_3",
  "OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4",
  "PENDING_UPDATED_QUOTATION",
  "PENDING_UPDATED_QUOTATION_ROUND_2",
  "PENDING_UPDATED_QUOTATION_ROUND_3",
  "PENDING_SPOC_QUOTATION_REVIEW",
  "PENDING_SPOC_QUOTATION_REVIEW_ROUND_2",
  "PENDING_SPOC_QUOTATION_REVIEW_ROUND_3",
  "PENDING_ASSIGNMENT_SPARE_PART_NEEDED",
  "PENDING_ASSIGNMENT_OUT_OF_WARRANTY",
  "OUT_OF_WARRANTY_ON_HOLD",
  "PENDING_RESOLUTION_OUT_OF_SCOPE",
  "PENDING_RESOLUTION_SPARE_PART_NEEDED",
  "PENDING_RESOLUTION_OUT_OF_WARRANTY",
] as const;

/**
 * A facility with this status can only ask to be reinstalled: CRM through the Reinstall component, a
 * facility user through any Additional Support request.
 */
export const UNINSTALLED_FACILITY_STATUS = "UNINSTALLED";

/**
 * CRM components whose observation and "is it working" answer are fixed, keyed by the upper-cased
 * component code.
 */
export const INSTALLATION_COMPONENTS: Record<string, { observation: string; systemFunctional: string }> = {
  UNINSTALL: { observation: "UninstallSolarSystem", systemFunctional: "FUNCTIONAL" },
  REINSTALL: { observation: "ReinstallSolarSystem", systemFunctional: "NON_FUNCTIONAL" },
};

export const REINSTALL_COMPONENT = "Reinstall";

/**
 * The facility users' Additional Support component (Incident.Component code, the HF ServiceDefs'
 * componentCode): no duplicate check. Its sub-types sit under several menuPaths (Shifting, Uninstall,
 * Reinstall, Call Back).
 */
export const HF_SUPPORT_COMPONENT = "ADDITIONAL_SUPPORT";

/** Facility user observations whose "is it working" answer is fixed, as the backend requires it. */
export const HF_INSTALLATION_OBSERVATIONS: Record<string, string> = {
  ADDITIONAL_SUPPORT_UNINSTALLATION_REQUIRED: "FUNCTIONAL",
  ADDITIONAL_SUPPORT_REINSTALLATION_REQUIRED: "NON_FUNCTIONAL",
};

/** ServiceDefs channels: HF for facility users; RMS for codes only rms-service raises (in no list). */
export const HF_CHANNEL = "HF";
export const RMS_CHANNEL = "RMS";

/** The component that needs an FIR / police letter before it can be submitted. */
export const THEFT_COMPONENT = "THEFT";

/** Workflow action by upper-cased component code; anything else is APPLY. */
export const CREATE_WORKFLOW_ACTIONS: Record<string, string> = {
  THEFT: "APPLY_THEFT",
  "RMS DEVICE": "APPLY_RMS_DEVICE",
};

export const MAX_COMMENT_LENGTH = 256;

const MB = 1024 * 1024;

/** Upload limits per kind (micro-ui specificFileConstraint). */
export const UPLOAD_LIMITS = {
  image: { maxFiles: 5, maxBytes: 10 * MB, accept: ".png,.jpg,.jpeg,image/*", pattern: /(jpg|jpeg|png|image)$/i },
  video: { maxFiles: 2, maxBytes: 50 * MB, accept: ".mp4,.avi,.mov,.wmv,video/*", pattern: /(mp4|mov|avi|wmv|video)$/i },
  fir: { maxFiles: 5, maxBytes: 5 * MB, accept: ".pdf,.jpg,.jpeg,.png,image/*", pattern: /(pdf|jpg|jpeg|png|image)$/i },
  /** Ticket Summary actions' files; each action narrows the types and count (see getActionForm). */
  document: { maxFiles: 10, maxBytes: 5 * MB, accept: ".pdf,.jpg,.jpeg,.png", pattern: /(pdf|jpe?g|png)$/i },
} as const;

/** Ticket Summary actions' files (R-11): photos or PDFs up to 5 MB, at most 5; videos up to 50 MB, at most 2. */
export const ACTION_UPLOAD_LIMITS = {
  document: { ...UPLOAD_LIMITS.document, maxFiles: 5 },
  video: { ...UPLOAD_LIMITS.video },
} satisfies Partial<Record<UploadKind, UploadLimit>>;

export type UploadKind = keyof typeof UPLOAD_LIMITS;

export interface UploadLimit {
  maxFiles: number;
  maxBytes: number;
  accept: string;
  pattern: RegExp;
}
