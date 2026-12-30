import { translateOr, useTranslate } from "@/shared";
import { DateField, FileTextIcon, FormSectionCard, Input, SearchableSelect } from "@/ui";
import { useId, useState } from "react";
import type { ProjectDetailsForm, ProjectTypeOption } from "../../types/project";
import { isJustificationCodeValid } from "../../utils/project-wizard";
import { STEP_TITLE_CLASS } from "./step-styles";

interface ProjectDetailsStepProps {
  value: ProjectDetailsForm;
  onChange: (value: ProjectDetailsForm) => void;
  projectTypes: ProjectTypeOption[];
  projectTypesLoading?: boolean;
  /** Fixed once the project is saved. */
  lockProjectType?: boolean;
  /** Fixed once the project is saved. */
  lockJustificationCode?: boolean;
  /** Fixed once the project is scheduled; the end date stays open. */
  lockStartDate?: boolean;
}

/** Step 1: the project's type, justification code and dates. */
export function ProjectDetailsStep({
  value,
  onChange,
  projectTypes,
  projectTypesLoading = false,
  lockProjectType = false,
  lockJustificationCode = false,
  lockStartDate = false,
}: Readonly<ProjectDetailsStepProps>) {
  const { t } = useTranslate();
  const codeId = useId();
  const codeHintId = useId();
  // Judged once the field is left, so the first keystrokes aren't flagged.
  const [codeTouched, setCodeTouched] = useState(false);
  const codeError =
    !lockJustificationCode && (codeTouched || value.justificationCode.length >= 9) && value.justificationCode
      ? isJustificationCodeValid(value.justificationCode)
        ? undefined
        : translateOr(t, "JUSTIFICATION_CODE_VALIDATION_ERROR", "Enter a code like JUS-12345 or SFJ-12345-1")
      : undefined;
  const datesError =
    value.startDate && value.endDate && value.startDate > value.endDate
      ? translateOr(t, "ES_PM_START_AFTER_END", "Start date cannot be after End date.")
      : undefined;

  return (
    <FormSectionCard
      icon={FileTextIcon}
      titleClassName={STEP_TITLE_CLASS}
      title={translateOr(t, "PM_CREATE_PROJECT_HEAD_PROJECT_DETAILS", "Project Details")}
      description={translateOr(
        t,
        "PM_CREATE_PROJECT_HEAD_PROJECT_DETAILS_DESC",
        "Enter the details of the project. The type and justification code cannot be changed once saved.",
      )}
    >
      <div className="max-w-md space-y-4">
        <SearchableSelect
          label={translateOr(t, "PM_CREATE_PROJECT_LABEL_PROJECT_TYPE", "Project Type")}
          required
          value={value.projectType}
          options={projectTypes}
          disabled={lockProjectType || projectTypesLoading}
          onChange={(option) => onChange({ ...value, projectType: option?.code ?? "" })}
        />

        <div className="space-y-1.5">
          <label htmlFor={codeId} className="text-sm font-medium text-foreground">
            {translateOr(t, "PM_CREATE_PROJECT_LABEL_JUSTIFICATION_CODE", "Justification Code")}
            <span className="text-destructive" aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </label>
          <Input
            id={codeId}
            value={value.justificationCode}
            disabled={lockJustificationCode}
            maxLength={11}
            placeholder={translateOr(t, "ES_PM_JUSTIFICATION_CODE_PLACEHOLDER", "e.g. JUS-12345")}
            aria-invalid={codeError ? true : undefined}
            aria-describedby={codeHintId}
            onBlur={() => setCodeTouched(true)}
            // The code is stored in capitals; typing it in lower case is no reason to reject it.
            onChange={(event) => onChange({ ...value, justificationCode: event.target.value.toUpperCase().trim() })}
          />
          <p id={codeHintId} className={codeError ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
            {codeError ??
              translateOr(
                t,
                "ES_PM_JUSTIFICATION_CODE_HINT",
                "JUS- or SFJ- and 5 digits, optionally followed by -1 digit (e.g. JUS-12345 or JUS-12345-1)",
              )}
          </p>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="mb-1.5 text-sm font-medium text-foreground">
            {translateOr(t, "PM_CREATE_PROJECT_LABEL_PROJECT_DATES", "Project Dates")}
            <span className="text-destructive" aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <DateField
              label={translateOr(t, "ES_PM_START_DATE", "Start Date")}
              value={value.startDate}
              max={value.endDate || undefined}
              disabled={lockStartDate}
              onChange={(startDate) => onChange({ ...value, startDate })}
            />
            <DateField
              label={translateOr(t, "ES_PM_END_DATE", "End Date")}
              value={value.endDate}
              min={value.startDate || undefined}
              error={datesError}
              onChange={(endDate) => onChange({ ...value, endDate })}
            />
          </div>
        </fieldset>
      </div>
    </FormSectionCard>
  );
}
