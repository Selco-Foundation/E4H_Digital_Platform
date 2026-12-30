import type { AssessmentFacility, PlanFacility } from "./assessment-details";

/** One filled-in assessment form; a facility can have several per phase, the newest counts. */
export interface AssessmentSubmission {
  id?: string;
  /** PHONE (the remote assessment) or FIELD (the on-site one). */
  assessmentPhase?: string;
  /** Picks the form schema the answers belong to. */
  formType?: string;
  outcome?: string;
  submittedByName?: string;
  /** The answers, keyed by the schema's `fieldName`. */
  submissionData?: Record<string, unknown> | null;
  serverReceivedTime?: number | null;
}

/** `plan/facility/_detail`'s facility: the list row plus its submissions. */
export interface PlanFacilityDetail extends PlanFacility {
  submissions?: AssessmentSubmission[] | null;
}

export interface PlanFacilityDetailResponse {
  facility?: PlanFacilityDetail | null;
}

/** One question of an assessment form, from MDMS `assessment.AssessmentMobileFormSchema`. */
export interface AssessmentFormProperty {
  fieldName: string;
  label?: string;
  order?: number;
  format?: string;
  /** A dropdown's, select's or radio's options; the answer holds the code. */
  enums?: Array<{ code: string; name?: string | null }> | null;
}

/** One page of an assessment form. */
export interface AssessmentFormPage {
  page: string;
  label?: string;
  order?: number;
  properties?: AssessmentFormProperty[] | null;
}

export interface AssessmentFormSchema {
  formType: string;
  pages?: AssessmentFormPage[] | null;
}

/** One assessment facility as the details page shows it. */
export interface AssessmentFacilityDetail extends AssessmentFacility {
  /** Empty when no reason was given. */
  decisionReason: string;
}

/** One answered question: an option's name when `translateValue`, else the answer as given. */
export interface AssessmentResponseField {
  label: string;
  value: string | string[];
  /** The value is a form option's name, which may become a translation key. */
  translateValue: boolean;
}

/** One answered page of a form. */
export interface AssessmentResponseSection {
  key: string;
  label: string;
  fields: AssessmentResponseField[];
}

/** What an assessment's status says about the facility so far. */
export type AssessmentOutcome = "ELIGIBLE" | "NOT_ELIGIBLE" | "AWAITING_RESULT";
