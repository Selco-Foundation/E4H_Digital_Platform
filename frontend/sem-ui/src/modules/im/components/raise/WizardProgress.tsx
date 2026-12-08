import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";

interface WizardProgressProps {
  step: number;
  total: number;
  /** The current step's name, e.g. "Select Component". */
  title: string;
}

/** "Step 1 of 4 · Select Component" with a percentage bar; the bar turns green on the last step. */
export function WizardProgress({ step, total, title }: WizardProgressProps) {
  const { t } = useTranslate();
  const percent = Math.round((step / total) * 100);
  const label = `${translateOr(t, "IM_STEP", "Step")} ${step} ${translateOr(t, "IM_STEP_OF", "of")} ${total}`;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-4 text-body-12 text-neutral-700">
        <span>
          {label} · {title}
        </span>
        <span>{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label} · ${title}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width]",
            step === total ? "bg-success-100" : "bg-primary-500",
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
