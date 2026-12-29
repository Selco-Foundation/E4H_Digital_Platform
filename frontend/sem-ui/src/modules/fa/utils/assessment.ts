import type { AssessmentFacility, AssessmentFormSchema, AssessmentSubmission, FormProperty } from "../types/assessment";

export interface AssessmentAnswer {
  label: string;
  values: string[];
  /**
   * Option names may be localization keys. Anything typed in must never be translated: i18next reads
   * the ":" in a time as a namespace, so "19:02" would come back as "02".
   */
  isOption: boolean;
}

export interface AssessmentSection {
  key: string;
  label: string;
  answers: AssessmentAnswer[];
}

const byOrder = (a: { order?: number }, b: { order?: number }) => (a.order ?? 0) - (b.order ?? 0);

function formatLongDate(value: unknown): string {
  const date = new Date(value as string | number);
  if (Number.isNaN(date.getTime())) {
    return String(value);
  }
  const month = date.toLocaleString("en-US", { month: "long" });
  return `${String(date.getDate()).padStart(2, "0")} ${month} ${date.getFullYear()}`;
}

function answerValues(property: FormProperty, value: unknown): string[] {
  const optionName = (code: unknown) =>
    String(property.enums?.find((option) => option?.code === code)?.name ?? code);

  if (Array.isArray(value)) {
    return value.map(optionName);
  }
  if (value === null || value === undefined || value === "") {
    return [];
  }
  if (property.enums?.length) {
    return [optionName(value)];
  }
  return [property.format === "date" ? formatLongDate(value) : String(value)];
}

/** The form's pages with what was answered on them. Pages the form skipped have no answers and are left out. */
function toSections(
  submission: AssessmentSubmission | undefined,
  schemas: AssessmentFormSchema[],
): AssessmentSection[] {
  const schema = submission && schemas.find((entry) => entry?.formType === submission.formType);
  return [...(schema?.pages ?? [])]
    .sort(byOrder)
    .map((page) => ({
      key: page.page ?? page.label ?? "",
      label: page.label ?? "",
      answers: [...(page.properties ?? [])]
        .sort(byOrder)
        .map((property) => ({
          label: property.label ?? "",
          values: answerValues(property, submission?.submissionData?.[property.fieldName ?? ""]),
          isOption: Boolean(property.enums?.length),
        }))
        .filter((answer) => answer.values.length),
    }))
    .filter((section) => section.answers.length);
}

function latestSubmission(facility: AssessmentFacility | undefined, phase: AssessmentSubmission["assessmentPhase"]) {
  return (facility?.submissions ?? [])
    .filter((submission) => submission?.assessmentPhase === phase)
    .reduce<AssessmentSubmission | undefined>(
      (latest, submission) =>
        !latest || (submission.serverReceivedTime ?? 0) > (latest.serverReceivedTime ?? 0) ? submission : latest,
      undefined,
    );
}

/** The latest answers from the phone call and from the site visit. */
export function assessmentSections(facility: AssessmentFacility | undefined, schemas: AssessmentFormSchema[]) {
  return {
    phone: toSections(latestSubmission(facility, "PHONE"), schemas),
    site: toSections(latestSubmission(facility, "FIELD"), schemas),
  };
}

export type AssessmentOutcome = "ELIGIBLE" | "NOT_ELIGIBLE" | "AWAITING_RESULT";

export function assessmentOutcome(status: string | undefined): AssessmentOutcome {
  if (status === "QUALIFIED") {
    return "ELIGIBLE";
  }
  return status === "NOT_QUALIFIED" ? "NOT_ELIGIBLE" : "AWAITING_RESULT";
}
