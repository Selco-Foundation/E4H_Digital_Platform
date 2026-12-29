export interface AssessmentSubmission {
  assessmentPhase?: "PHONE" | "FIELD";
  formType?: string;
  serverReceivedTime?: number;
  submissionData?: Record<string, unknown>;
}

export interface AssessmentFacility {
  planFacilityId?: string;
  facilityName?: string;
  facilityType?: string;
  district?: string;
  block?: string;
  phoneStatus?: string;
  fieldStatus?: string;
  overallStatus?: string;
  remarks?: string;
  submissions?: AssessmentSubmission[];
}

export interface AssessmentFacilityResponse {
  facility?: AssessmentFacility;
}

export interface FormProperty {
  label?: string;
  fieldName?: string;
  order?: number;
  format?: string;
  enums?: Array<{ code?: string; name?: string }>;
}

/** An MDMS `assessment.AssessmentMobileFormSchema` record. */
export interface AssessmentFormSchema {
  formType?: string;
  pages?: Array<{ page?: string; label?: string; order?: number; properties?: FormProperty[] }>;
}
