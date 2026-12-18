import type { WorkflowDocument } from "./activity-facility";

/** The installation under review: the facts in the review page's info card. */
export interface ReviewFacilityDetails {
  id: string;
  facilityName: string;
  projectName?: string;
  fieldPlanName?: string;
  facilityType?: string;
  status: string;
  canAct: boolean;
  district?: string;
  block?: string;
  systemType?: string;
  solarSolutionDesignType?: string;
  totalSystemCapacity?: string;
  isRectificationSite: boolean;
}

export interface AuditReason {
  reason: string;
  comment?: string;
}

/** The reasons given for one part of the report at one workflow step. */
export interface AuditSectionReasons {
  /** The part of the report (asset type or section key). */
  section: string;
  /** The title the reviewer saw, when it was saved with the reasons. */
  sectionLabel?: string;
  reasons: AuditReason[];
}

export interface AuditCheckpoint {
  id: string;
  status: string;
  /** DD/MM/YYYY. */
  date: string;
  sections: AuditSectionReasons[];
}

export interface FacilityReviewDetail {
  facility: ReviewFacilityDetails;
  /** Newest first. */
  auditTrail: AuditCheckpoint[];
  /** The latest workflow step's action: its documents are only shown after some actions. */
  latestAction?: string;
  /** The latest step's documents, sent back unchanged with the decision. */
  workflowDocuments: WorkflowDocument[];
}

/** One asset of an asset type, e.g. "Panel 2". */
export interface ReviewAssetItem {
  assetId?: string;
  serialNumber?: string;
  capacity?: string;
  isPotentialDuplicate: boolean;
  /** Facilities already using this serial number. */
  duplicateFacilityNames: string[];
  imageUrls: string[];
}

/** All assets of one type at the installation: a review section. */
export interface ReviewAssetGroup {
  assetType: string;
  count: number;
  system?: string;
  capacity?: string;
  warrantyStartDate?: string;
  warrantyDuration?: string;
  brand?: string;
  items: ReviewAssetItem[];
}

/** A file the field team uploaded, with what its storage says about it. */
export interface ReviewFile {
  url: string;
  name: string;
  /** Human-readable, e.g. "1.2 MB". */
  size?: string;
  /** Extension, e.g. "pdf"; "unknown" when storage didn't say. */
  fileType?: string;
}

/** The documents of one review section, loaded when the section is opened. */
export interface SectionDocuments {
  /** An asset section's photos. */
  images: string[];
  /** An asset section's videos. */
  videos: ReviewFile[];
  /** An installation image section's photos. */
  installationImages: string[];
  /** The completion report generated from the bill of materials. */
  report?: ReviewFile;
  supportingDocuments: ReviewFile[];
  completionCertificates: ReviewFile[];
  handoverDocuments: ReviewFile[];
  warrantyCards: ReviewFile[];
}

/** An installation image the field team had to take, from MDMS, for the installation's system type. */
export interface InstallationImageCriterion {
  code: string;
  shortTitle: string;
  description?: string;
  requiredCount?: number;
}

/** A reason the reviewer gives for rejecting part of the report. */
export interface RejectionReason {
  id: string;
  /** The MDMS reason's name, as installation-ui stores it. */
  reason: string;
  comment: string;
}

/** Rejection reasons by review section key. */
export type SectionRejectionReasons = Record<string, RejectionReason[]>;

export interface RejectionReasonOption {
  code: string;
  name: string;
}
