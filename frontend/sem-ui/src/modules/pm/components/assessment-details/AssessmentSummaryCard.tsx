import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import type { ReactNode } from "react";
import type { AssessmentSummary } from "../../types/assessment-details";

interface AssessmentSummaryCardProps {
  /** Absent while the plan loads. */
  summary: AssessmentSummary | undefined;
  /** Shown at the card's top right, beside its title (the plan's Edit button). */
  action?: ReactNode;
}

/**
 * The plan's facility count, assessment progress and results, above its facilities. Titled like
 * the project's details card, with the plan's own actions at its top right.
 */
export function AssessmentSummaryCard({ summary, action }: AssessmentSummaryCardProps) {
  const { t } = useTranslate();
  const show = (value: string | number) => (summary ? value : "-");

  const items = [
    {
      key: "total",
      label: translateOr(t, "PM_ASSESSMENT_TOTAL_FACILITIES", "Total Facilities"),
      value: show(summary?.totalFacilities ?? 0),
    },
    {
      key: "remote",
      label: translateOr(t, "PM_ASSESSMENT_REMOTE_ASSESSMENTS", "Remote Assessments"),
      value: show(`${summary?.remoteAssessmentDone ?? 0} / ${summary?.remoteAssessmentTotal ?? 0}`),
    },
    {
      key: "onsite",
      label: translateOr(t, "PM_ASSESSMENT_ONSITE_ASSESSMENTS", "On-site Assessments"),
      value: show(`${summary?.onSiteAssessmentDone ?? 0} / ${summary?.onSiteAssessmentAssigned ?? 0}`),
    },
    {
      key: "eligible",
      label: translateOr(t, "PM_ASSESSMENT_ELIGIBLE", "Eligible"),
      value: show(summary?.eligible ?? 0),
      className: summary ? "text-success-100" : undefined,
    },
    {
      key: "notEligible",
      label: translateOr(t, "PM_ASSESSMENT_NOT_ELIGIBLE", "Not Eligible"),
      value: show(summary?.notEligible ?? 0),
      className: summary ? "text-failure-100" : undefined,
    },
  ];

  return (
    // The installation plan's info card: style guide shadow-xs and a 0.5px Neutral_200 border.
    <section className="space-y-6 rounded-xl border-[0.5px] border-neutral-200 bg-neutral-25 px-6 py-5 shadow-xs">
      {/* The project details card's header: 16px semibold title, actions on the right. */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-body-8 text-neutral-950">
          {translateOr(t, "ES_PM_ASSESSMENT_PLAN_DETAILS", "Assessment Plan Details")}
        </h2>
        {action}
      </div>
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((item) => (
          <div key={item.key}>
            <p className="text-body-9 text-neutral-700">{item.label}</p>
            <p className={cn("text-body-10 text-neutral-950 tabular-nums", item.className)}>{item.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
