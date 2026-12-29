import { useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import { ChevronDownIcon, ChevronRightIcon, TimelineCurrentStepIcon, TimelineDoneStepIcon } from "./icons";

export interface TimelineStep {
  id: string;
  title: string;
  date: string;
}

interface TimelineProps<TStep extends TimelineStep> {
  /** At least one, newest first. */
  steps: TStep[];
  /** The picked step's details. */
  renderDetails: (step: TStep) => ReactNode;
}

/**
 * A timeline: steps on the left (newest first, first one picked), the picked step's details on the right.
 * Below lg the details open inline under the tapped step instead, as the mobile frame. The list is
 * 380px wide with 80px steps 4px apart, each joined to the next by a fading dotted line (Figma).
 */
export function Timeline<TStep extends TimelineStep>({ steps, renderDetails }: TimelineProps<TStep>) {
  const [pickedId, setPickedId] = useState<string>();
  const [openId, setOpenId] = useState<string>();
  const picked = steps.find((step) => step.id === pickedId) ?? steps[0];

  if (!picked) {
    return null;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      {/* self-start: the list must not stretch to the details column's height. */}
      <ol className="space-y-1 self-start">
        {steps.map((step, index) => {
          const isPicked = step.id === picked.id;
          const isOpen = step.id === openId;
          const isLast = index === steps.length - 1;
          return (
            <li key={step.id} className={cn("relative rounded-lg", isOpen && "max-lg:bg-primary-50")}>
              {/* The dotted line to the next step: 6px under this step's icon, down to the next icon,
                  fading out (Figma). The oldest step has none, so the line never runs past it. */}
              {isLast ? null : (
                <span
                  aria-hidden="true"
                  className="absolute top-[58px] -bottom-8 left-[30px] w-px bg-[linear-gradient(to_bottom,#036297_33%,var(--color-gradient-sky))] [mask-image:repeating-linear-gradient(to_bottom,#000_0_3px,transparent_3px_6px)]"
                />
              )}
              <button
                type="button"
                aria-current={isPicked ? "step" : undefined}
                aria-expanded={isOpen}
                onClick={() => {
                  setPickedId(step.id);
                  setOpenId(isOpen ? undefined : step.id);
                }}
                className={cn(
                  "flex h-20 w-full cursor-pointer items-center gap-[22px] rounded-lg pr-3 pl-[18px] text-left transition-colors",
                  isPicked ? "lg:bg-primary-50" : "lg:hover:bg-neutral-50",
                )}
              >
                {isPicked ? (
                  <TimelineCurrentStepIcon className="relative z-10 size-6 shrink-0" />
                ) : (
                  <TimelineDoneStepIcon className="relative z-10 size-6 shrink-0" />
                )}
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block text-body-10 wrap-anywhere",
                      isPicked ? "text-primary-600" : "text-neutral-950",
                    )}
                  >
                    {step.title}
                  </span>
                  <span className="block text-body-12 text-neutral-500">{step.date}</span>
                </span>
                {isPicked ? (
                  <ChevronRightIcon
                    className="hidden size-5 shrink-0 text-primary-600 lg:block"
                    strokeWidth={2.4}
                    aria-hidden="true"
                  />
                ) : null}
                <ChevronDownIcon
                  className={cn("size-4 shrink-0 text-primary-500 transition-transform lg:hidden", isOpen && "rotate-180")}
                  aria-hidden="true"
                />
              </button>
              {isOpen ? (
                <div className="pr-4 pb-4 pl-14 lg:hidden">
                  {renderDetails(step)}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="hidden min-w-0 lg:block">
        <section aria-label={picked.title} className="min-w-0 border-l border-neutral-200 pl-6">
          <h3 className="text-h7 text-neutral-950">{picked.title}</h3>
          <div className="mt-4">{renderDetails(picked)}</div>
        </section>
      </div>
    </div>
  );
}
