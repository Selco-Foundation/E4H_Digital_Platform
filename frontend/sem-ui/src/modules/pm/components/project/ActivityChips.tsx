import { translateOr, useTranslate } from "@/shared";
import type { PlanListItem } from "../../types/plan";

/** A plan's activities as the style guide's success chips: 24px, 16px corners, 12px medium text. */
export function ActivityChips({ activities }: { activities: PlanListItem["activities"] }) {
  const { t } = useTranslate();

  if (!activities.length) {
    return <span>-</span>;
  }

  return (
    <span className="flex flex-wrap gap-2">
      {activities.map((activity) => (
        <span
          key={activity.labelKey ?? activity.name}
          className="inline-flex h-6 items-center rounded-2xl bg-[#e6fff4] px-2 text-body-13 whitespace-nowrap text-success-100"
        >
          {activity.labelKey ? translateOr(t, activity.labelKey, activity.name) : activity.name}
        </span>
      ))}
    </span>
  );
}
