import { translateOr, useTranslate } from "@/shared";
import { Button } from "@/ui";

interface AssessmentFacilityActionBarProps {
  canAssignOnSite: boolean;
  canMarkEligible: boolean;
  canMarkNotEligible: boolean;
  isSubmitting: boolean;
  onAssignOnSite: () => void;
  onMarkEligible: () => void;
  onMarkNotEligible: () => void;
}

/** The facility's decisions, styled as the plan list's buttons for the same actions. */
export function AssessmentFacilityActionBar({
  canAssignOnSite,
  canMarkEligible,
  canMarkNotEligible,
  isSubmitting,
  onAssignOnSite,
  onMarkEligible,
  onMarkNotEligible,
}: AssessmentFacilityActionBarProps) {
  const { t } = useTranslate();

  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-neutral-200 pt-4">
      <Button type="button" size="sm" disabled={!canAssignOnSite || isSubmitting} onClick={onAssignOnSite}>
        {translateOr(t, "PM_ASSESSMENT_ACTION_ASSIGN_ONSITE", "Assign for On-site Assessment")}
      </Button>
      <Button type="button" variant="outline" size="sm" disabled={!canMarkEligible || isSubmitting} onClick={onMarkEligible}>
        {translateOr(t, "PM_ASSESSMENT_ACTION_MARK_ELIGIBLE", "Mark Eligible")}
      </Button>
      <Button
        type="button"
        variant="destructive"
        size="sm"
        disabled={!canMarkNotEligible || isSubmitting}
        onClick={onMarkNotEligible}
      >
        {translateOr(t, "PM_ASSESSMENT_ACTION_MARK_NOT_ELIGIBLE", "Mark Not Eligible")}
      </Button>
    </div>
  );
}
