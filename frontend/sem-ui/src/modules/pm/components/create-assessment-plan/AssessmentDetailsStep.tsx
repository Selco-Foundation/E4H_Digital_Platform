import { translateOr, useTranslate } from "@/shared";
import { ClipboardListIcon, DateField, FormSectionCard, Input } from "@/ui";
import { useId, useMemo } from "react";
import type { AssessmentDetailsForm } from "../../types/assessment-plan";
import type { ProjectGeographyDetails } from "../../types/project";
import { projectBoundaryHierarchy } from "../../utils/field-plan-wizard";
import { narrowToJurisdiction, type JurisdictionScope } from "../../utils/jurisdiction";
import { GeographyFields } from "../create-project/GeographyDetailsStep";
import { STEP_TITLE_CLASS } from "../create-project/step-styles";

interface AssessmentDetailsStepProps {
  value: AssessmentDetailsForm;
  onChange: (value: AssessmentDetailsForm) => void;
  /** The project's places: the plan picks among them. */
  projectGeography: ProjectGeographyDetails | undefined;
  /** The project's dates, `yyyy-MM-dd`: the plan's must fall inside them. */
  projectStartDate: string;
  projectEndDate: string;
  /** Districts and blocks a submitted plan already holds. */
  locked: ReadonlySet<string>;
  /** The user's Project Manager areas: only the project's places inside them are offered. */
  jurisdiction?: JurisdictionScope;
}

/** Step 1: the assessment plan's name, where it runs (inside the project's places) and when. */
export function AssessmentDetailsStep({
  value,
  onChange,
  projectGeography,
  projectStartDate,
  projectEndDate,
  locked,
  jurisdiction,
}: Readonly<AssessmentDetailsStepProps>) {
  const { t } = useTranslate();
  const nameId = useId();
  const stateCode = projectGeography?.state?.code ?? "";
  const hierarchy = useMemo(
    () =>
      narrowToJurisdiction(
        projectBoundaryHierarchy(projectGeography),
        jurisdiction,
        new Set([...value.districtCodes, ...value.blockCodes, ...locked]),
      ),
    [projectGeography, jurisdiction, value.districtCodes, value.blockCodes, locked],
  );
  const datesError =
    value.startDate && value.endDate && value.startDate > value.endDate
      ? translateOr(t, "ES_PM_START_AFTER_END", "Start date cannot be after End date.")
      : undefined;

  return (
    <FormSectionCard
      icon={ClipboardListIcon}
      titleClassName={STEP_TITLE_CLASS}
      title={translateOr(t, "PM_CREATE_ASSESSMENT_HEAD_ASSESSMENT_DETAILS", "Assessment Details")}
      description={translateOr(
        t,
        "PM_CREATE_ASSESSMENT_HEAD_ASSESSMENT_DETAILS_DESC",
        "Name the assessment plan and choose where and when it runs",
      )}
    >
      <div className="space-y-6">
        <div className="space-y-1.5 lg:max-w-[420px]">
          <label htmlFor={nameId} className="text-sm font-medium text-foreground">
            {translateOr(t, "PM_CREATE_ASSESSMENT_LABEL_ASSESSMENT_NAME", "Assessment Name")}
            <span className="text-destructive" aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </label>
          <Input
            id={nameId}
            value={value.name}
            maxLength={128}
            onChange={(event) => onChange({ ...value, name: event.target.value })}
          />
        </div>

        <GeographyFields
          value={{ stateCode, districtCodes: value.districtCodes, blockCodes: value.blockCodes }}
          onChange={(geography) =>
            onChange({ ...value, districtCodes: geography.districtCodes, blockCodes: geography.blockCodes })
          }
          hierarchy={hierarchy}
          lockState
          locked={locked}
          lockReason={translateOr(t, "ES_PM_ASSESSMENT_PLAN_LOCKED", "Already part of the assessment plan")}
          labels={{
            state: translateOr(t, "PM_CREATE_ASSESSMENT_LABEL_STATE", "State"),
            districts: translateOr(t, "PM_CREATE_ASSESSMENT_LABEL_DISTRICTS", "District(s)"),
            blocks: translateOr(t, "PM_CREATE_ASSESSMENT_LABEL_BLOCKS", "Block(s)"),
          }}
        />

        <fieldset className="space-y-1.5 lg:max-w-[420px]">
          <legend className="mb-1.5 text-sm font-medium text-foreground">
            {translateOr(t, "PM_CREATE_ASSESSMENT_LABEL_ASSESSMENT_DATES", "Assessment Dates")}
            <span className="text-destructive" aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <DateField
              label={translateOr(t, "ES_PM_START_DATE", "Start Date")}
              value={value.startDate}
              min={projectStartDate || undefined}
              max={value.endDate || projectEndDate || undefined}
              onChange={(startDate) => onChange({ ...value, startDate })}
            />
            <DateField
              label={translateOr(t, "ES_PM_END_DATE", "End Date")}
              value={value.endDate}
              min={value.startDate || projectStartDate || undefined}
              max={projectEndDate || undefined}
              error={datesError}
              onChange={(endDate) => onChange({ ...value, endDate })}
            />
          </div>
        </fieldset>
      </div>
    </FormSectionCard>
  );
}
