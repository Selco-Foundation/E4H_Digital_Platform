import type { ReactNode } from "react";
import { cn } from "@/ui/lib/utils";

export interface ReviewInfoItem {
  label: string;
  value: ReactNode;
}

interface ReviewInfoCardProps {
  items: ReviewInfoItem[];
  /** Shown in the top-right corner, e.g. a "Rectification" tag. */
  badge?: ReactNode;
  /** Tints the card, for an installation that needs extra attention. */
  highlighted?: boolean;
}

/** The facts at the top of a review page: label over value, four to a row on desktop. */
export function ReviewInfoCard({ items, badge, highlighted = false }: ReviewInfoCardProps) {
  return (
    <section
      className={cn(
        "relative rounded-xl border px-6 py-5 shadow-default",
        highlighted ? "border-primary-500 bg-primary-50" : "border-neutral-200 bg-neutral-25",
      )}
    >
      {badge ? <div className="absolute top-4 right-4">{badge}</div> : null}
      <dl className={cn("grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-4", badge && "pr-28")}>
        {items.map((item) => (
          <div key={item.label} className="min-w-0 space-y-1">
            {/* As the ticket summary's details: Neutral_700 label, 14px medium Neutral_950 value. */}
            <dt className="text-body-9 text-neutral-700">{item.label}</dt>
            <dd className="text-body-10 text-neutral-950 wrap-anywhere">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
