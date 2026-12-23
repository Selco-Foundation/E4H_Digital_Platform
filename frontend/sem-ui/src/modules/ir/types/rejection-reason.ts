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
