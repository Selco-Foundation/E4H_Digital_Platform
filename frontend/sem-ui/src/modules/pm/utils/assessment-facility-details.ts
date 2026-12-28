import type {
  AssessmentFacilityDetail,
  AssessmentFormProperty,
  AssessmentFormSchema,
  AssessmentOutcome,
  AssessmentResponseSection,
  AssessmentSubmission,
  PlanFacilityDetail,
} from "../types/assessment-facility-details";
import { toAssessmentFacility } from "./assessment-details";
import { formatEpochDdMonthYyyy } from "./date-format";

export function toAssessmentFacilityDetail(detail: PlanFacilityDetail): AssessmentFacilityDetail {
  return { ...toAssessmentFacility(detail), decisionReason: detail.remarks ?? "" };
}

/** A qualified assessment points to Eligible, a not-qualified one to Not Eligible; else it waits. */
export function assessmentOutcome(status: string): AssessmentOutcome {
  if (status === "QUALIFIED") return "ELIGIBLE";
  if (status === "NOT_QUALIFIED") return "NOT_ELIGIBLE";
  return "AWAITING_RESULT";
}

function latestSubmission(submissions: AssessmentSubmission[], phase: string) {
  return submissions
    .filter((submission) => submission.assessmentPhase === phase)
    .reduce<AssessmentSubmission | null>(
      (latest, submission) =>
        !latest || (submission.serverReceivedTime ?? 0) > (latest.serverReceivedTime ?? 0) ? submission : latest,
      null,
    );
}

const byOrder = <T extends { order?: number }>(items: T[] | null | undefined): T[] =>
  [...(items ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

/**
 * An answer as text, or null when it wasn't answered. An option's code becomes its name; a date is
 * written "05 January 2026"; anything else is shown as given, never as a translation key.
 */
function answerText(property: AssessmentFormProperty, raw: unknown): string | string[] | null {
  const optionName = (code: unknown) => {
    const name = property.enums?.find((option) => option.code === code)?.name;
    return name ?? String(code);
  };

  if (Array.isArray(raw)) {
    return raw.length ? raw.map(optionName) : null;
  }
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }
  if (property.enums?.length) {
    return optionName(raw);
  }
  if (property.format === "date") {
    const date = new Date(raw as string | number);
    return Number.isNaN(date.getTime()) ? String(raw) : formatEpochDdMonthYyyy(date.getTime());
  }
  return String(raw);
}

/**
 * The submission's answered pages, in the form's order. A page with no answer is left out, which
 * also skips the pages the mobile form hid, without evaluating its visibility rules here.
 */
function responseSections(
  submission: AssessmentSubmission | null,
  schemas: AssessmentFormSchema[],
): AssessmentResponseSection[] {
  if (!submission) return [];
  const schema = schemas.find((item) => item.formType === submission.formType);
  if (!schema) return [];

  return byOrder(schema.pages)
    .map((page) => ({
      key: page.page,
      label: page.label ?? page.page,
      fields: byOrder(page.properties).flatMap((property) => {
        const value = answerText(property, submission.submissionData?.[property.fieldName]);
        return value === null
          ? []
          : [{ label: property.label ?? property.fieldName, value, translateValue: Boolean(property.enums?.length) }];
      }),
    }))
    .filter((section) => section.fields.length > 0);
}

/** The newest remote and on-site submissions' answers, laid out by their MDMS form schemas. */
export function buildAssessmentResponseSections(
  submissions: AssessmentSubmission[],
  schemas: AssessmentFormSchema[],
): { remoteSections: AssessmentResponseSection[]; siteSections: AssessmentResponseSection[] } {
  return {
    remoteSections: responseSections(latestSubmission(submissions, "PHONE"), schemas),
    siteSections: responseSections(latestSubmission(submissions, "FIELD"), schemas),
  };
}
