import { employeeHomePath, translateOr, useAuthStore, useTranslate } from "@/shared";
import { ReviewInfoCard, Skeleton, TopBar, UnderlineTabs } from "@/ui";
import { useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { FacilityActivityTab } from "../../components/facility-details/FacilityActivityTab";
import { FacilityAmcTab } from "../../components/facility-details/FacilityAmcTab";
import { FacilityAssetTab } from "../../components/facility-details/FacilityAssetTab";
import { useFacilityDetail } from "../../hooks/use-facility-details";
import type { FacilityDetailsRouteSearch } from "../../routes";
import type { FacilityDetail, FacilityDetailsTab } from "../../types/facility-details";
import { hasPmAccess } from "../../utils/access";
import { HEALTH_FACILITY_CATEGORY, toFacilityDetailsTab } from "../../utils/facility-details";
import { pmFacilitiesPath } from "../../utils/paths";
import { boundaryLabel } from "../../utils/project-labels";

type Translate = (key: string) => string;

/**
 * installation-ui's facts in its order. A health facility shows its HFR and NIN ids; any other shows
 * its PoC's username instead.
 */
function facilityFacts(t: Translate, facility: FacilityDetail) {
  const isHealth = facility.categoryCode === HEALTH_FACILITY_CATEGORY;
  const place = (code: string) => (code ? boundaryLabel(t, code) : "-");
  return [
    { label: translateOr(t, "CS_FACILITY_ID", "Facility ID"), value: facility.id || "-" },
    { label: translateOr(t, "FACILITY_NAME", "Facility Name"), value: facility.facilityName },
    { label: translateOr(t, "FACILITY_CATEGORY", "Facility Category"), value: facility.categoryName },
    { label: translateOr(t, "FACILITY_TYPE", "Facility Type"), value: facility.typeName },
    {
      label: translateOr(t, "FACILITY_SOLAR_SOLUTION_DESIGN_TYPE", "Solar Solution Design Type"),
      value: facility.solarDesignName,
    },
    { label: translateOr(t, "FACILITY_POC_NAME", "PoC Name"), value: facility.pocName },
    ...(isHealth ? [] : [{ label: translateOr(t, "FACILITY_POC_USERNAME", "PoC Username"), value: facility.pocUsername }]),
    { label: translateOr(t, "FACILITY_POC_PHONE", "PoC Phone"), value: facility.pocPhone },
    { label: translateOr(t, "FACILITY_POC_EMAIL", "PoC Email"), value: facility.pocEmail },
    ...(isHealth
      ? [
          { label: translateOr(t, "FACILITY_HFR_ID", "HFR ID"), value: facility.hfrId },
          { label: translateOr(t, "FACILITY_NIN_ID", "NIN ID"), value: facility.ninId },
        ]
      : []),
    { label: translateOr(t, "FACILITY_LATITUDE", "Latitude"), value: facility.latitude },
    { label: translateOr(t, "FACILITY_LONGITUDE", "Longitude"), value: facility.longitude },
    { label: translateOr(t, "CS_STATE", "State"), value: place(facility.state) },
    { label: translateOr(t, "CS_DISTRICT", "District"), value: place(facility.district) },
    { label: translateOr(t, "CS_BLOCK", "Block"), value: place(facility.block) },
  ];
}

/** One registered facility: its facts, then its activities, assets and AMCs in tabs, as installation-ui. */
export function FacilityDetailsPage() {
  const { t } = useTranslate();
  const user = useAuthStore((state) => state.user);

  // The route's path is computed at runtime via contextPath(), so there's no static `Route` export
  // for the typed params and search; read them loosely instead. The router decodes the id's "%2F".
  const { facilityId = "" } = useParams({ strict: false }) as { facilityId?: string };
  const search = useSearch({ strict: false }) as FacilityDetailsRouteSearch;
  const navigate = useNavigate() as (opts: {
    search: (prev: FacilityDetailsRouteSearch) => FacilityDetailsRouteSearch;
    replace?: boolean;
  }) => Promise<void>;

  const tab = toFacilityDetailsTab(search.tab);
  const facilityQuery = useFacilityDetail(facilityId || undefined);

  if (!hasPmAccess(user?.roles)) {
    return null;
  }

  const facility = facilityQuery.data;
  const facilitiesTitle = translateOr(t, "FACILITIES", "Facilities");
  const title = facility?.facilityName ?? (facilityQuery.isPending ? "" : facilityId);

  const tabs: Array<{ value: FacilityDetailsTab; label: string }> = [
    { value: "activity", label: translateOr(t, "ACTIVITY", "Activity") },
    { value: "asset", label: translateOr(t, "ASSET", "Asset") },
    { value: "amc", label: translateOr(t, "AMC", "AMC") },
  ];

  const message = (text: string) => (
    <div className="rounded-xl bg-neutral-25 px-6 py-16 text-center text-body-9 text-neutral-500 shadow-default">
      {text}
    </div>
  );

  let body;
  if (facilityQuery.isError) {
    body = message(translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results"));
  } else if (facilityQuery.isPending) {
    body = <Skeleton className="h-40 w-full rounded-xl" />;
  } else if (!facility) {
    body = message(translateOr(t, "CS_NO_FACILITIES_FOUND", "No facilities found"));
  } else {
    body = (
      <>
        <ReviewInfoCard items={facilityFacts(t, facility)} />

        <div className="space-y-4">
          <UnderlineTabs
            tabs={tabs}
            value={tab}
            onValueChange={(next) => {
              void navigate({ search: (prev) => ({ ...prev, tab: next === "activity" ? undefined : next }), replace: true });
            }}
            ariaLabel={translateOr(t, "DETAILS", "Details")}
          />
          {tab === "activity" ? <FacilityActivityTab facilityId={facilityId} /> : null}
          {tab === "asset" ? <FacilityAssetTab facilityId={facilityId} /> : null}
          {tab === "amc" ? <FacilityAmcTab facilityId={facilityId} /> : null}
        </div>
      </>
    );
  }

  return (
    <div className="space-y-6">
      <TopBar
        title={title}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_OVERVIEW", "Overview"), to: employeeHomePath() },
          { label: facilitiesTitle, to: pmFacilitiesPath() },
          { label: facilityId },
        ]}
      />
      {body}
    </div>
  );
}
