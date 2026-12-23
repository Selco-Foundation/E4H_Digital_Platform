import { translateOr, useTranslate } from "@/shared";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { PlanKind, PlanListItem } from "../../types/plan";
import { planStatusLabel } from "../../utils/project-labels";
import { ActivityChips } from "./ActivityChips";
import type { PlanLink } from "./PlanTable";

interface PlanCardListProps {
  kind: PlanKind;
  plans: PlanListItem[];
  statusLabel: string;
  linkFor: (plan: PlanListItem) => PlanLink;
}

interface CardField {
  key: string;
  label: string;
  value: ReactNode;
  /** A chip beside its label sits 8px away; plain text 4px. */
  isChip?: boolean;
}

/**
 * Phone-width plan list: one tappable card per plan with the table's fields as "Label: value"
 * lines. Card per the mobile list design: 0.5px Primary_300 border, 12px corners, 16px 12px
 * padding, 8px gaps.
 */
export function PlanCardList({ kind, plans, statusLabel, linkFor }: PlanCardListProps) {
  const { t } = useTranslate();

  const fieldsFor = (plan: PlanListItem): CardField[] => [
    {
      key: "activities",
      label: translateOr(t, "ACTIVITIES", "Activities"),
      value: <ActivityChips activities={plan.activities} />,
      isChip: true,
    },
    { key: "startDate", label: translateOr(t, "START_DATE", "Start Date"), value: plan.startDate },
    { key: "endDate", label: translateOr(t, "END_DATE", "End Date"), value: plan.endDate },
    ...(kind === "assessment"
      ? [
          {
            key: "facilities",
            label: translateOr(t, "NUMBER_OF_HEALTH_FACILITIES", "No. of Health Facilities"),
            value: plan.healthFacilitiesCount ?? 0,
          },
        ]
      : []),
    { key: "status", label: statusLabel, value: planStatusLabel(t, kind, plan.status) },
  ];

  return (
    <ul className="flex flex-col gap-4">
      {plans.map((plan) => {
        const link = linkFor(plan);
        return (
          <li key={plan.id}>
            <Link
              to={link.to}
              search={link.search}
              className="flex flex-col gap-2 rounded-xl border-[0.5px] border-primary-300 bg-neutral-25 px-3 py-4 hover:border-primary-500"
            >
              <span className="truncate text-body-10 text-neutral-950" title={plan.name}>
                {plan.name}
              </span>
              <dl className="flex flex-col gap-2">
                {fieldsFor(plan).map((field) => (
                  <div key={field.key} className={field.isChip ? "flex items-center gap-2" : "flex items-start gap-1"}>
                    <dt className="shrink-0 text-body-12 text-neutral-500">{field.label}:</dt>
                    <dd className="min-w-0 truncate text-body-13 text-neutral-950">{field.value}</dd>
                  </div>
                ))}
              </dl>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
