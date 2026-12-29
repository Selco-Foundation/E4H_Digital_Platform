import { translateOr, useTranslate } from "@/shared";
import { FormSectionCard, MapPinIcon } from "@/ui";
import { useMemo } from "react";
import type { AmcGeographyForm } from "../../types/amc-plan";
import type { ProjectGeographyDetails } from "../../types/project";
import { projectBoundaryHierarchy } from "../../utils/field-plan-wizard";
import { narrowToJurisdiction, type JurisdictionScope } from "../../utils/jurisdiction";
import { GeographyFields } from "../create-project/GeographyDetailsStep";
import { STEP_TITLE_CLASS } from "../create-project/step-styles";

interface AmcGeographyStepProps {
  value: AmcGeographyForm;
  onChange: (value: AmcGeographyForm) => void;
  /** The project's places: the AMC picks among them. */
  projectGeography: ProjectGeographyDetails | undefined;
  /** The user's Project Manager areas: only the project's places inside them are offered. */
  jurisdiction?: JurisdictionScope;
}

const NOTHING_LOCKED: ReadonlySet<string> = new Set();

/** Step 1: the districts and blocks of the project's state that the AMC covers. */
export function AmcGeographyStep({
  value,
  onChange,
  projectGeography,
  jurisdiction,
}: Readonly<AmcGeographyStepProps>) {
  const { t } = useTranslate();
  const stateCode = projectGeography?.state?.code ?? "";
  const hierarchy = useMemo(
    () =>
      narrowToJurisdiction(
        projectBoundaryHierarchy(projectGeography),
        jurisdiction,
        new Set([...value.districtCodes, ...value.blockCodes]),
      ),
    [projectGeography, jurisdiction, value.districtCodes, value.blockCodes],
  );

  return (
    <FormSectionCard
      icon={MapPinIcon}
      titleClassName={STEP_TITLE_CLASS}
      title={translateOr(t, "PM_CREATE_AMC_HEAD_GEOGRAPHY_DETAILS", "Geography Details")}
      description={translateOr(
        t,
        "PM_CREATE_FIELD_PLAN_HEAD_FIELD_PLAN_DETAILS_DESC",
        "Choose the districts and blocks of the project that the AMC covers",
      )}
    >
      <GeographyFields
        value={{ stateCode, districtCodes: value.districtCodes, blockCodes: value.blockCodes }}
        onChange={(geography) => onChange({ districtCodes: geography.districtCodes, blockCodes: geography.blockCodes })}
        hierarchy={hierarchy}
        lockState
        locked={NOTHING_LOCKED}
        labels={{
          state: translateOr(t, "PM_CREATE_FIELD_PLAN_LABEL_STATE", "State"),
          districts: translateOr(t, "PM_CREATE_FIELD_PLAN_LABEL_DISTRICTS", "District(s)"),
          blocks: translateOr(t, "PM_CREATE_FIELD_PLAN_LABEL_BLOCKS", "Block(s)"),
        }}
      />
    </FormSectionCard>
  );
}
