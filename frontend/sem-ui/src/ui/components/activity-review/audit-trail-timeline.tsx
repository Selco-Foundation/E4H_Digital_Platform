import { cn } from "@/ui/lib/utils";

export interface AuditTrailReason {
  reason: string;
  comment?: string;
}

export interface AuditTrailSection {
  id: string;
  label: string;
  reasons: AuditTrailReason[];
}

export interface AuditTrailCheckpoint {
  id: string;
  /** The status the report moved to, already translated. */
  label: string;
  date: string;
  /** Rejections are marked in red. */
  rejected?: boolean;
  /** The reasons given, grouped by the part of the report they are about. */
  sections?: AuditTrailSection[];
}

interface AuditTrailTimelineProps {
  title: string;
  /** Newest first. */
  checkpoints: AuditTrailCheckpoint[];
}

/**
 * A report's workflow history, newest first, laid out as the design's timeline: 16px/12px row padding,
 * a 28px marker column, the status (14px semibold) over its date (12px Neutral_500), and a dotted line
 * down to the next status. The newest status has a Primary_600 label (no row tint). The markers
 * stay dots: blue for the newest, red for a rejection, light blue otherwise.
 */
export function AuditTrailTimeline({ title, checkpoints }: AuditTrailTimelineProps) {
  if (!checkpoints.length) {
    return null;
  }

  return (
    <section className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-25 px-6 py-5 shadow-default">
      <h2 className="text-body-8 text-neutral-950">{title}</h2>
      <ol>
        {checkpoints.map((checkpoint, index) => {
          const latest = index === 0;
          return (
            <li key={checkpoint.id} className="relative flex items-start gap-3 py-3 pr-3 pl-4">
              {index < checkpoints.length - 1 ? (
                // From 4px under this marker to 4px above the next one (the next row's 12px top padding).
                <span
                  aria-hidden="true"
                  className="absolute top-11 -bottom-2 left-[29px] border-l-2 border-dotted border-primary-500"
                />
              ) : null}
              <span className="flex size-7 shrink-0 items-center justify-center" aria-hidden="true">
                <span
                  className={cn(
                    "size-2.5 rounded-full",
                    checkpoint.rejected ? "bg-failure-100" : latest ? "bg-primary-500" : "bg-primary-300",
                  )}
                />
              </span>
              <div className="min-w-0 flex-1 space-y-2 pl-2">
                <div className="space-y-0.5">
                  <p className={cn("text-body-11 wrap-anywhere", latest ? "text-primary-600" : "text-neutral-950")}>
                    {checkpoint.label}
                  </p>
                  <p className="text-body-12 text-neutral-500">{checkpoint.date}</p>
                </div>
                {checkpoint.sections?.map((section) => (
                  <div key={section.id} className="space-y-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
                    <p className="text-body-13 text-primary-600 wrap-anywhere">{section.label}</p>
                    <ul className="space-y-1">
                      {section.reasons.map((reason, reasonIndex) => (
                        <li key={reasonIndex} className="text-body-9 text-neutral-950 wrap-anywhere">
                          <span className="font-medium">{reason.reason}</span>
                          {reason.comment ? <span className="text-neutral-600"> — {reason.comment}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
