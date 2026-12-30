import { translateOr, useTranslate } from "@/shared";
import type { ReactNode } from "react";
import type { InstallationPlan } from "../../types/installation-plan";
import { assignedFacilitiesCount, unassignedFacilitiesCount } from "../../utils/installation-plan-mapping";

interface PlanInfoCardProps {
  plan: InstallationPlan | undefined;
  /** Shown at the card's top right, beside its title (the plan's Download Reports button). */
  action?: ReactNode;
}

/**
 * The plan's dates, assignment counts and completion, above its worklist. Titled like the PM
 * project details card, with the plan's own actions at its top right.
 */
export function PlanInfoCard({ plan, action }: PlanInfoCardProps) {
  const { t } = useTranslate();
  const completionRate = plan?.completionRate ?? 0;

  const items = [
    { key: "start", label: translateOr(t, "CORE_COMMON_START_DATE", "Start Date"), value: plan?.startDate ?? "-" },
    {
      key: "end",
      label: translateOr(t, "CORE_COMMON_COMPLETION_DATE", "Completion Date"),
      value: plan?.endDate ?? "-",
    },
    {
      key: "unassigned",
      label: translateOr(t, "FIELD_PLAN_NO_OF_FACILITIES_UNASSIGNED", "Unassigned Facilities"),
      value: plan ? unassignedFacilitiesCount(plan.statusCounts) : "-",
    },
    {
      key: "assigned",
      label: translateOr(t, "FIELD_PLAN_NO_OF_FACILITIES_ASSIGNED", "Assigned Facilities"),
      value: plan ? assignedFacilitiesCount(plan.statusCounts) : "-",
    },
  ];

  return (
    // Same card as the filter card below it: style guide shadow-xs and a 0.5px Neutral_200 border.
    <section className="space-y-6 rounded-xl border-[0.5px] border-neutral-200 bg-neutral-25 px-6 py-5 shadow-xs">
      {/* The project details card's header: 16px semibold title, actions on the right. */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-body-8 text-neutral-950">
          {translateOr(t, "QC_INSTALLATION_PLAN_DETAILS", "Installation Plan Details")}
        </h2>
        {action}
      </div>
      <div className="grid gap-6 sm:grid-cols-3 lg:grid-cols-5">
        {items.map((item) => (
          <div key={item.key}>
            {/* As the ticket summary's details: Neutral_700 label, 14px medium Neutral_950 value. */}
            <p className="text-body-9 text-neutral-700">{item.label}</p>
            <p className="text-body-10 text-neutral-950">{item.value}</p>
          </div>
        ))}
        <div>
          <p className="text-body-9 text-neutral-700">
            {translateOr(t, "FIELD_PLAN_COMPLETION_RATE", "Completion Rate")}
          </p>
          <div className="flex h-6 items-center gap-2">
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={completionRate}
              aria-label={translateOr(t, "FIELD_PLAN_COMPLETION_RATE", "Completion Rate")}
              className="h-2 w-24 overflow-hidden rounded-full bg-primary-100"
            >
              <div className="h-full rounded-full bg-primary-500" style={{ width: `${completionRate}%` }} />
            </div>
            <span className="text-body-10 text-neutral-950">{completionRate}%</span>
          </div>
        </div>
      </div>
    </section>
  );
}
