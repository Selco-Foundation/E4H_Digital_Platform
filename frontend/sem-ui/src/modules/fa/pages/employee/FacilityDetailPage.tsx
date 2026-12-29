import { employeeHomePath, translateOr, useTranslate } from "@/shared";
import { LoadingCard, MessageCard, TopBar, UnderlineTabs } from "@/ui";
import { useParams } from "@tanstack/react-router";
import { useState } from "react";
import { ActivityTab } from "../../components/details/ActivityTab";
import { AmcTab } from "../../components/details/AmcTab";
import { AssetTab } from "../../components/details/AssetTab";
import { FacilityInfoSection } from "../../components/details/FacilityInfoSection";
import { VendorSection } from "../../components/details/VendorSection";
import { useFacilityRecord } from "../../hooks/use-facilities";
import { facilitiesPath } from "../../utils/paths";

type FacilityTab = "ACTIVITY" | "ASSET" | "AMC";

/** One facility: its details and vendors, and tabs for the work done there, its assets and its maintenance. */
export function FacilityDetailPage() {
  const { t } = useTranslate();
  const { facilityId = "" } = useParams({ strict: false });
  const { data: facility, isLoading, isError } = useFacilityRecord(facilityId);
  const [tab, setTab] = useState<FacilityTab>("ACTIVITY");

  let content;
  if (isLoading) {
    content = <LoadingCard />;
  } else if (isError) {
    content = <MessageCard>{translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}</MessageCard>;
  } else if (!facility) {
    content = <MessageCard>{translateOr(t, "CS_NO_FACILITIES_FOUND", "No facilities found")}</MessageCard>;
  } else {
    content = (
      <>
        <FacilityInfoSection facility={facility} />
        <VendorSection facilityId={facilityId} />
        <UnderlineTabs
          ariaLabel={translateOr(t, "FACILITY_DETAILS", "Facility Details")}
          tabs={[
            { value: "ACTIVITY", label: translateOr(t, "ACTIVITY", "Activity") },
            { value: "ASSET", label: translateOr(t, "ASSET", "Asset") },
            { value: "AMC", label: translateOr(t, "AMC", "AMC") },
          ]}
          value={tab}
          onValueChange={setTab}
        />
        {tab === "ACTIVITY" ? <ActivityTab facilityId={facilityId} /> : null}
        {tab === "ASSET" ? <AssetTab facilityId={facilityId} /> : null}
        {tab === "AMC" ? <AmcTab facilityId={facilityId} /> : null}
      </>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar
        title={`${facilityId} ${translateOr(t, "DETAILS", "Details")}`}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: translateOr(t, "CS_COMMON_FACILITIES", "Facilities"), to: facilitiesPath() },
          { label: facility?.facility_name || facilityId },
        ]}
      />
      {content}
    </div>
  );
}
