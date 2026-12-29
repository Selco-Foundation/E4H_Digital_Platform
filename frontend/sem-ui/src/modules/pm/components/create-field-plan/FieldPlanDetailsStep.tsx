import { translateOr, useTranslate } from "@/shared";
import { ClipboardListIcon, DateField, FormSectionCard, MultiSelect } from "@/ui";
import { useMemo } from "react";
import type { ActivityMaster, FieldPlanDetailsForm } from "../../types/field-plan";
import type { ProjectGeographyDetails } from "../../types/project";
import { projectBoundaryHierarchy } from "../../utils/field-plan-wizard";
import { narrowToJurisdiction, type JurisdictionScope } from "../../utils/jurisdiction";
import { GeographyFields } from "../create-project/GeographyDetailsStep";
import { STEP_TITLE_CLASS } from "../create-project/step-styles";

interface FieldPlanDetailsStepProps {
  value: FieldPlanDetailsForm;
  onChange: (value: FieldPlanDetailsForm) => void;
  /** The project's places: the plan picks among them. */
  projectGeography: ProjectGeographyDetails | undefined;
  /** The project's dates, `yyyy-MM-dd`: the plan's must fall inside them. */
  projectStartDate: string;
  projectEndDate: string;
  /** The activities a plan can hold. */
  activities: ActivityMaster[];
  activitiesLoading?: boolean;
  /** Districts, blocks and activities a scheduled plan already holds. */
  locked: ReadonlySet<string>;
  /** The user's Project Manager areas: only the project's places inside them are offered. */
  jurisdiction?: JurisdictionScope;
}

/** Step 1: where the field plan runs (inside the project's places), when, and what work it holds. */
export function FieldPlanDetailsStep({
  value,
  onChange,
  projectGeography,
  projectStartDate,
  projectEndDate,
  activities,
  activitiesLoading = false,
  locked,
  jurisdiction,
}: Readonly<FieldPlanDetailsStepProps>) {
  const { t } = useTranslate();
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
  const lockReason = translateOr(t, "ES_PM_FIELD_PLAN_LOCKED", "Already part of the field plan");
  const lockedActivities = useMemo(
    () =>
      new Map(
        activities.filter((activity) => locked.has(activity.code)).map((activity) => [activity.code, lockReason]),
      ),
    [activities, locked, lockReason],
  );
  const datesError =
    value.startDate && value.endDate && value.startDate > value.endDate
      ? translateOr(t, "ES_PM_START_AFTER_END", "The start date must be on or before the end date")
      : undefined;

  return (
    <FormSectionCard
      icon={ClipboardListIcon}
      titleClassName={STEP_TITLE_CLASS}
      title={translateOr(t, "PM_CREATE_FIELD_PLAN_HEAD_FIELD_PLAN_DETAILS", "Field Plan Details")}
      description={translateOr(
        t,
        "PM_CREATE_FIELD_PLAN_HEAD_FIELD_PLAN_DETAILS_DESC",
        "Choose the places, dates and activities of this field plan",
      )}
    >
      <div className="space-y-6">
        <GeographyFields
          value={{ stateCode, districtCodes: value.districtCodes, blockCodes: value.blockCodes }}
          onChange={(geography) =>
            onChange({ ...value, districtCodes: geography.districtCodes, blockCodes: geography.blockCodes })
          }
          hierarchy={hierarchy}
          lockState
          locked={locked}
          lockReason={lockReason}
          labels={{
            state: translateOr(t, "PM_CREATE_FIELD_PLAN_LABEL_STATE", "State"),
            districts: translateOr(t, "PM_CREATE_FIELD_PLAN_LABEL_DISTRICTS", "District(s)"),
            blocks: translateOr(t, "PM_CREATE_FIELD_PLAN_LABEL_BLOCKS", "Block(s)"),
          }}
        />

        <div className="space-y-4 lg:max-w-[420px]">
          <fieldset className="space-y-1.5">
            <legend className="mb-1.5 text-sm font-medium text-foreground">
              {translateOr(t, "PM_CREATE_FIELD_PLAN_LABEL_FIELD_PLAN_DATES", "Field Plan Dates")}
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

          <div className="space-y-1.5">
            <MultiSelect
              label={translateOr(t, "PM_CREATE_FIELD_PLAN_LABEL_ACTIVITIES", "Activities")}
              required
              options={activities}
              selected={value.activityCodes}
              loading={activitiesLoading}
              locked={lockedActivities}
              onChange={(activityCodes) =>
                onChange({
                  ...value,
                  // Clearing all keeps the activities the plan already holds.
                  activityCodes: [...new Set([...activityCodes, ...value.activityCodes.filter((code) => locked.has(code))])],
                })
              }
            />
            <p className="text-xs text-muted-foreground">
              {translateOr(t, "PM_CREATE_FIELD_PLAN_LABEL_ACTIVITIES_DESC", "The work this field plan covers")}
            </p>
          </div>
        </div>
      </div>
    </FormSectionCard>
  );
}
