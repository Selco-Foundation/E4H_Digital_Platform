import type { ReactNode } from "react";
import { cn } from "@/ui/lib/utils";

export interface LabeledValue {
  label: string;
  value: ReactNode;
  /** Marks the value as a problem, e.g. a serial number already used elsewhere. */
  warning?: boolean;
}

interface LabeledValueGroupProps {
  title: string;
  items?: LabeledValue[];
  /** Extra content under the rows, e.g. photos. */
  children?: ReactNode;
}

/** A titled box of label/value rows inside a review section. */
export function LabeledValueGroup({ title, items = [], children }: LabeledValueGroupProps) {
  if (!items.length && !children) {
    return null;
  }

  return (
    // 8px between the blue title and the rows under it, as in the design.
    <div className="space-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
      <p className="text-body-10 text-primary-600">{title}</p>
      {items.length ? (
        <dl className="space-y-2">
          {items.map((item) => (
            <div key={item.label} className="flex flex-wrap gap-x-4 gap-y-0.5">
              <dt className="w-48 shrink-0 text-body-10 text-neutral-950">{item.label}</dt>
              <dd
                className={cn(
                  "min-w-0 flex-1 basis-48 text-body-9 wrap-anywhere",
                  item.warning ? "text-failure-100" : "text-neutral-950",
                )}
              >
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {children}
    </div>
  );
}
