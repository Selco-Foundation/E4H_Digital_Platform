import { fillPlaceholders, translateOr, useTranslate } from "@/shared";

interface WizardProgressProps {
  /** 1-based. */
  step: number;
  total: number;
  /** The current step's name, already translated, e.g. "Select Component". */
  title: string;
}

/*
 * Style guide "Progress Bar": "Step 1 of 4 · Select Component" in 12/18 regular #4A5560 with the
 * percentage in 12/18 medium #1C1C1C at the far end, 8px below them an 8px #F1F3F5 track with 4px
 * corners, filled in #02669E.
 */
export function WizardProgress({ step, total, title }: Readonly<WizardProgressProps>) {
  const { t } = useTranslate();
  const percent = total > 0 ? Math.round((step / total) * 100) : 0;
  const label = `${fillPlaceholders(translateOr(t, "ES_COMMON_STEP_OF_TOTAL", "Step {{step}} of {{total}}"), {
    step: String(step),
    total: String(total),
  })} · ${title}`;

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex w-full items-start justify-between gap-4">
        <span className="text-body-12 text-[#4A5560]">{label}</span>
        <span className="text-body-13 text-[#1C1C1C]">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="flex h-2 w-full overflow-hidden rounded-[4px] bg-[#F1F3F5]"
      >
        <div className="h-full bg-[#02669E] transition-[width]" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
