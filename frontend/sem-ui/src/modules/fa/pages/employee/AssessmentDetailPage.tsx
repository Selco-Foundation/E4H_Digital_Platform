import { employeeHomePath, translateOr, useTranslate } from "@/shared";
import { ClipboardListIcon, FormSectionCard, INFO_CARD, INFO_GRID, InfoItem, LoadingCard, MessageCard, TopBar } from "@/ui";
import { useParams } from "@tanstack/react-router";
import { AssessmentAnswers } from "../../components/activity/AssessmentAnswers";
import { useAssessmentFacility, useAssessmentFormSchemas } from "../../hooks/use-assessment";
import type { AssessmentFacility } from "../../types/assessment";
import { assessmentOutcome, assessmentSections } from "../../utils/assessment";
import { codeLabel } from "../../utils/labels";
import { facilitiesPath, facilityPath } from "../../utils/paths";

/** A facility's assessment before installation: how it was judged, and the answers from the call and the visit. */
export function AssessmentDetailPage() {
  const { t } = useTranslate();
  const { facilityId = "", planFacilityId = "" } = useParams({ strict: false });
  const { data: assessment, isLoading, isError } = useAssessmentFacility(planFacilityId);
  const schemas = useAssessmentFormSchemas();
  const facilityName = assessment?.facilityName || facilityId;

  let content;
  if (isLoading || schemas.isLoading) {
    content = <LoadingCard />;
  } else if (isError || schemas.isError) {
    content = <MessageCard>{translateOr(t, "CS_COMMON_ERROR_LOADING_RESULTS", "Unable to load results")}</MessageCard>;
  } else if (!assessment) {
    content = <MessageCard>{translateOr(t, "CS_NO_ACTIVITIES_FOUND", "No activities found")}</MessageCard>;
  } else {
    const { phone, site } = assessmentSections(assessment, schemas.data ?? []);
    content = (
      <>
        <AssessmentInfoCard assessment={assessment} />
        <AssessmentAnswers
          title={translateOr(t, "PM_ASSESSMENT_RESPONSES", "Assessment Responses")}
          sections={phone}
        />
        <AssessmentAnswers
          title={translateOr(t, "PM_ASSESSMENT_SITE_RESPONSES", "Site Assessment Responses")}
          sections={site}
        />
      </>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <TopBar
        title={facilityName}
        breadcrumbs={[
          { label: translateOr(t, "CORE_COMMON_HOME", "Home"), to: employeeHomePath() },
          { label: translateOr(t, "CS_COMMON_FACILITIES", "Facilities"), to: facilitiesPath() },
          { label: facilityName, to: facilityPath(facilityId) },
          { label: translateOr(t, "ASSESSMENT_DETAILS", "Assessment Details") },
        ]}
      />
      {content}
    </div>
  );
}

function AssessmentInfoCard({ assessment }: { assessment: AssessmentFacility }) {
  const { t } = useTranslate();
  const { facilityType, district, block, phoneStatus, fieldStatus, overallStatus, remarks } = assessment;
  const statusLabel = (status: string) => codeLabel(t, "PM_ASSESSMENT_FACILITY_STATUS_", status);
  const outcomeLabel = (status: string | undefined) =>
    codeLabel(t, "PM_ASSESSMENT_OUTCOME_", assessmentOutcome(status));

  return (
    <FormSectionCard
      {...INFO_CARD}
      icon={ClipboardListIcon}
      title={translateOr(t, "ASSESSMENT_DETAILS", "Assessment Details")}
    >
      <dl className={INFO_GRID}>
        <InfoItem label={translateOr(t, "PM_ASSESSMENT_HF_TYPE", "Facility Type")} value={facilityType || "-"} />
        <InfoItem
          label={translateOr(t, "PM_ASSESSMENT_DISTRICT_BLOCK", "District / Block")}
          value={`${district || "-"} / ${block || "-"}`}
        />
        <InfoItem
          label={translateOr(t, "PM_ASSESSMENT_REMOTE_STATUS", "Remote Assessment Status")}
          value={statusLabel(phoneStatus || "NOT_INITIATED")}
        />
        <InfoItem
          label={translateOr(t, "PM_ASSESSMENT_PHONE_OUTCOME", "Remote Assessment Outcome")}
          value={outcomeLabel(phoneStatus)}
        />
        <InfoItem
          label={translateOr(t, "PM_ASSESSMENT_ONSITE_STATUS", "On-site Assessment Status")}
          value={statusLabel(fieldStatus || "NOT_INITIATED")}
        />
        <InfoItem
          label={translateOr(t, "PM_ASSESSMENT_FIELD_OUTCOME", "On-site Assessment Outcome")}
          value={outcomeLabel(fieldStatus)}
        />
        <InfoItem
          label={translateOr(t, "PM_ASSESSMENT_OVERALL_STATUS", "Overall Status")}
          value={overallStatus ? statusLabel(overallStatus) : "-"}
        />
        {remarks ? (
          <InfoItem label={translateOr(t, "PM_ASSESSMENT_DECISION_REASON", "Decision Reason")} value={remarks} />
        ) : null}
      </dl>
    </FormSectionCard>
  );
}
