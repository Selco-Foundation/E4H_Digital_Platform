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

/** A report's workflow history: one dot per status change, newest first, with the reasons given. */
export function AuditTrailTimeline({ title, checkpoints }: AuditTrailTimelineProps) {
  if (!checkpoints.length) {
    return null;
  }

  return (
    <section className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-25 px-6 py-5 shadow-default">
      <h2 className="text-body-8 text-neutral-950">{title}</h2>
      <ol>
        {checkpoints.map((checkpoint, index) => (
          <li key={checkpoint.id} className="flex gap-3">
            <div className="flex flex-col items-center pt-1.5" aria-hidden="true">
              <span
                className={cn(
                  "size-2.5 shrink-0 rounded-full",
                  checkpoint.rejected ? "bg-failure-100" : index === 0 ? "bg-primary-500" : "bg-primary-300",
                )}
              />
              {index < checkpoints.length - 1 ? <span className="w-px flex-1 bg-neutral-200" /> : null}
            </div>
            <div className="min-w-0 flex-1 space-y-2 pb-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="min-w-0 text-body-10 text-neutral-950 wrap-anywhere">{checkpoint.label}</p>
                <p className="shrink-0 text-body-12 text-neutral-500">{checkpoint.date}</p>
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
        ))}
      </ol>
    </section>
  );
}
