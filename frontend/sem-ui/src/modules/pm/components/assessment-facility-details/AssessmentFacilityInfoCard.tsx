import { translateOr, useTranslate } from "@/shared";
import { ReviewInfoCard, type ReviewInfoItem } from "@/ui";
import type { AssessmentFacilityDetail } from "../../types/assessment-facility-details";
import { assessmentOutcome } from "../../utils/assessment-facility-details";
import { AssessmentStatusPill } from "../assessment-details/AssessmentStatusPill";

interface AssessmentFacilityInfoCardProps {
  /** Its type already as the MDMS name. */
  facility: AssessmentFacilityDetail;
}

/**
 * The facility's facts: each assessment's status beside what it points to, then the result and,
 * when one was given, why it goes against both assessments.
 */
export function AssessmentFacilityInfoCard({ facility }: AssessmentFacilityInfoCardProps) {
  const { t } = useTranslate();
  const outcomeLabel = (status: string) => {
    const outcome = assessmentOutcome(status);
    return translateOr(t, `PM_ASSESSMENT_OUTCOME_${outcome}`, outcome);
  };

  const items: ReviewInfoItem[] = [
    { label: translateOr(t, "PM_ASSESSMENT_HF_TYPE", "Facility Type"), value: facility.facilityType || "-" },
    {
      label: translateOr(t, "PM_ASSESSMENT_DISTRICT_BLOCK", "District / Block"),
      value: `${facility.district || "-"} / ${facility.block || "-"}`,
    },
    {
      label: translateOr(t, "PM_ASSESSMENT_REMOTE_STATUS", "Remote Assessment Status"),
      value: <AssessmentStatusPill status={facility.remoteStatus} />,
    },
    { label: translateOr(t, "PM_ASSESSMENT_PHONE_OUTCOME", "Phone Outcome"), value: outcomeLabel(facility.remoteStatus) },
    {
      label: translateOr(t, "PM_ASSESSMENT_ONSITE_STATUS", "On-site Assessment Status"),
      value: <AssessmentStatusPill status={facility.onSiteStatus} />,
    },
    { label: translateOr(t, "PM_ASSESSMENT_FIELD_OUTCOME", "Field Outcome"), value: outcomeLabel(facility.onSiteStatus) },
    {
      label: translateOr(t, "PM_ASSESSMENT_OVERALL_STATUS", "Result"),
      value: <AssessmentStatusPill status={facility.result} />,
    },
  ];
  if (facility.decisionReason) {
    items.push({
      label: translateOr(t, "PM_ASSESSMENT_DECISION_REASON", "Decision Reason"),
      value: facility.decisionReason,
    });
  }

  return <ReviewInfoCard items={items} />;
}
