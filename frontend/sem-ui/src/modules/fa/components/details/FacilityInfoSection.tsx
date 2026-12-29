import { translateOr, useTranslate } from "@/shared";
import { BuildingIcon, Button, FormSectionCard, INFO_CARD, INFO_GRID, InfoItem } from "@/ui";
import { useState } from "react";
import { masterName, useFacilityMasters } from "../../hooks/use-facility-masters";
import type { FacilityRecord } from "../../types/facility";
import { HEALTH } from "../../utils/facility-form";
import { boundaryName } from "../../utils/facility-list";
import { EditFacilityDialog } from "../facility/EditFacilityDialog";

/** A facility's own details and where it is, and the way to edit them. */
export function FacilityInfoSection({ facility }: { facility: FacilityRecord }) {
  const { t } = useTranslate();
  const { data: masters } = useFacilityMasters();
  const [isEditing, setIsEditing] = useState(false);
  const isHealth = facility.facility_category === HEALTH;
  const place = (code: string | undefined) => code && boundaryName(t, code);

  return (
    <>
      <FormSectionCard
        {...INFO_CARD}
        icon={BuildingIcon}
        title={translateOr(t, "FACILITY_DETAILS", "Facility Details")}
        action={
          <Button type="button" variant="outline" size="sm" onClick={() => setIsEditing(true)}>
            {translateOr(t, "CORE_COMMON_EDIT", "Edit")}
          </Button>
        }
      >
        <dl className={INFO_GRID}>
          <InfoItem label={translateOr(t, "FACILITY_NAME", "Facility Name")} value={facility.facility_name} />
          <InfoItem
            label={translateOr(t, "FACILITY_CATEGORY", "Facility Category")}
            value={masterName(masters?.categories, facility.facility_category)}
          />
          <InfoItem
            label={translateOr(t, "FACILITY_TYPE", "Facility Type")}
            value={masterName(masters?.types, facility.facility_type)}
          />
          <InfoItem
            label={translateOr(t, "FACILITY_SOLAR_SOLUTION_DESIGN_TYPE", "Solar Solution Design Type")}
            value={masterName(masters?.designTypes, facility.facility_details?.solar_solution_design_type)}
          />
          <InfoItem label={translateOr(t, "FACILITY_POC_NAME", "PoC Name")} value={facility.facility_poc_name} />
          {isHealth ? null : (
            <InfoItem
              label={translateOr(t, "FACILITY_POC_USERNAME", "PoC Username")}
              value={facility.facility_poc_username}
            />
          )}
          <InfoItem label={translateOr(t, "FACILITY_POC_PHONE", "PoC Phone")} value={facility.facility_poc_phone} />
          <InfoItem label={translateOr(t, "FACILITY_POC_EMAIL", "PoC Email")} value={facility.facility_poc_email} />
          {isHealth ? (
            <>
              <InfoItem label={translateOr(t, "FACILITY_HFR_ID", "HFR ID")} value={facility.hfr_id} />
              <InfoItem label={translateOr(t, "FACILITY_NIN_ID", "NIN ID")} value={facility.nin_id} />
            </>
          ) : null}
          <InfoItem
            label={translateOr(t, "FACILITY_LATITUDE", "Latitude")}
            value={facility.address?.latitude?.toString()}
          />
          <InfoItem
            label={translateOr(t, "FACILITY_LONGITUDE", "Longitude")}
            value={facility.address?.longitude?.toString()}
          />
        </dl>
        <h3 className="mt-6 mb-4 text-body-8 text-neutral-950">
          {translateOr(t, "GEOGRAPHY_DETAILS", "Geography Details")}
        </h3>
        <dl className={INFO_GRID}>
          <InfoItem label={translateOr(t, "CS_STATE", "State")} value={place(facility.boundary?.state)} />
          <InfoItem label={translateOr(t, "CS_DISTRICT", "District")} value={place(facility.boundary?.district)} />
          <InfoItem label={translateOr(t, "CS_BLOCK", "Block")} value={place(facility.boundary?.block)} />
        </dl>
      </FormSectionCard>
      <EditFacilityDialog open={isEditing} onClose={() => setIsEditing(false)} facility={facility} />
    </>
  );
}
