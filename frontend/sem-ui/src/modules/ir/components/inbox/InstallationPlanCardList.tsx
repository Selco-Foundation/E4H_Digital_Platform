import { translateOr, useTranslate } from "@/shared";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { InstallationPlan } from "../../types/installation-plan";
import { irActivitiesPath } from "../../utils/paths";

interface InstallationPlanCardListProps {
  plans: InstallationPlan[];
}

interface CardField {
  key: string;
  label: string;
  value: ReactNode;
  /** A chip beside its label sits 8px away; plain text 4px. */
  isChip?: boolean;
}

/**
 * Phone-width plan list: one tappable card per plan with the table's fields as "Label: value" lines.
 * Card per the mobile design: 0.5px Primary_300 border, 12px corners, 16px 12px padding, 8px gaps.
 */
export function InstallationPlanCardList({ plans }: InstallationPlanCardListProps) {
  const { t } = useTranslate();

  const fieldsFor = (plan: InstallationPlan): CardField[] => [
    {
      key: "activityType",
      label: translateOr(t, "CS_ACTIVITY_TYPE", "Activity Type"),
      value: plan.activityType || "-",
    },
    { key: "facilities", label: translateOr(t, "CS_HEALTH_FACILITIES", "Facilities"), value: plan.facilitiesCount },
    { key: "startDate", label: translateOr(t, "CS_START_DATE", "Start Date"), value: plan.startDate },
    { key: "endDate", label: translateOr(t, "CS_END_DATE", "End Date"), value: plan.endDate },
    {
      key: "pending",
      label: translateOr(t, "QC_PENDING_REVIEW", "Pending Review"),
      // Same colours as the table's pending badge; the chip's size and shape follow the mobile design.
      value: (
        <span className="inline-flex h-5 min-w-8 items-center justify-center rounded-full bg-primary-100 px-2 py-0.5 text-body-13 text-primary-700">
          {plan.pendingReviewCount}
        </span>
      ),
      isChip: true,
    },
    { key: "completion", label: translateOr(t, "CS_COMPLETION_RATE", "Completion"), value: `${plan.completionRate}%` },
  ];

  return (
    <ul className="flex flex-col gap-4">
      {plans.map((plan) => (
        <li key={plan.id}>
          <Link
            to={irActivitiesPath(plan.id)}
            className="flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4 hover:border-primary-500"
          >
            <span className="truncate text-body-10 text-neutral-950" title={plan.name}>
              {plan.name}
            </span>
            <dl className="flex flex-col gap-2">
              {fieldsFor(plan).map((field) => (
                <div key={field.key} className={field.isChip ? "flex items-start gap-2" : "flex items-start gap-1"}>
                  <dt className="shrink-0 text-body-12 text-neutral-500">{field.label}:</dt>
                  <dd className="min-w-0 truncate text-body-13 text-neutral-950">{field.value}</dd>
                </div>
              ))}
            </dl>
          </Link>
        </li>
      ))}
    </ul>
  );
}
