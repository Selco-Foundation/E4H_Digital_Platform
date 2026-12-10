import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { Check, ChevronDown, ChevronRight, CircleDot, Download, File, Loader2Icon } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { TimelineDocument, TimelineEntry } from "../../utils/ticket-summary";
import { downloadFile, getUrlExtension } from "../../utils/download";
import { fieldValue } from "./TicketDetailsGrid";

/**
 * The timeline: steps on the left (newest first, first one picked), the picked step's details on the right.
 * Below lg the details open inline under the tapped step instead, as the mobile frame. The list is
 * 380px wide with steps 84px apart, joined by a dotted blue line (Figma).
 */
export function TicketTimeline({ entries }: { entries: TimelineEntry[] }) {
  const { t } = useTranslate();
  const [pickedId, setPickedId] = useState<string>();
  const [openId, setOpenId] = useState<string>();
  const picked = entries.find((entry) => entry.id === pickedId) ?? entries[0];

  if (!picked) {
    return <p className="text-body-9 text-neutral-500">{translateOr(t, "IM_NO_TIMELINE", "No updates yet")}</p>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)]">
      <ol className="relative space-y-[5px]">
        {entries.length > 1 ? (
          <span
            aria-hidden="true"
            className="absolute top-10 bottom-10 left-7 border-l-2 border-dotted border-primary-500"
          />
        ) : null}
        {entries.map((entry) => {
          const isPicked = entry.id === picked.id;
          const isOpen = entry.id === openId;
          return (
            <li key={entry.id} className={cn("rounded-lg", isOpen && "max-lg:bg-primary-50")}>
              <button
                type="button"
                aria-current={isPicked ? "step" : undefined}
                aria-expanded={isOpen}
                onClick={() => {
                  setPickedId(entry.id);
                  setOpenId(isOpen ? undefined : entry.id);
                }}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-4 rounded-lg px-4 py-5 text-left transition-colors",
                  isPicked ? "lg:bg-primary-50" : "lg:hover:bg-neutral-50",
                )}
              >
                <span
                  className={cn(
                    "relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full",
                    isPicked ? "bg-neutral-25 text-primary-500" : "bg-primary-50 text-primary-500",
                  )}
                >
                  {isPicked ? (
                    <CircleDot className="size-6" aria-hidden="true" />
                  ) : (
                    <Check className="size-3.5" aria-hidden="true" />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block text-body-10 wrap-anywhere",
                      isPicked ? "text-primary-500" : "text-neutral-950",
                    )}
                  >
                    {translateOr(t, entry.titleKey, entry.title)}
                  </span>
                  <span className="block text-body-12 text-neutral-500">{entry.date}</span>
                </span>
                {isPicked ? (
                  <ChevronRight className="hidden size-4 shrink-0 text-primary-500 lg:block" aria-hidden="true" />
                ) : null}
                <ChevronDown
                  className={cn("size-4 shrink-0 text-primary-500 transition-transform lg:hidden", isOpen && "rotate-180")}
                  aria-hidden="true"
                />
              </button>
              {isOpen ? (
                <div className="pr-4 pb-4 pl-14 lg:hidden">
                  <TimelineFacts entry={entry} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="hidden min-w-0 lg:block">
        <TimelineDetails entry={picked} />
      </div>
    </div>
  );
}

function TimelineDetails({ entry }: { entry: TimelineEntry }) {
  const { t } = useTranslate();

  return (
    <section
      aria-label={translateOr(t, entry.titleKey, entry.title)}
      className="min-w-0 border-l border-neutral-200 pl-6"
    >
      <h3 className="text-h7 text-neutral-950">{translateOr(t, entry.titleKey, entry.title)}</h3>
      <div className="mt-4">
        <TimelineFacts entry={entry} />
      </div>
    </section>
  );
}

/** Who updated the step, their contact, its reasons, comments and documents. */
function TimelineFacts({ entry }: { entry: TimelineEntry }) {
  const { t } = useTranslate();

  return (
    <dl className="space-y-4 lg:space-y-5">
      <Detail label={translateOr(t, "IM_UPDATED_BY", "Updated by")}>{entry.updatedBy || "-"}</Detail>
      {entry.contact ? <Detail label={translateOr(t, "IM_CONTACT", "Contact")}>{entry.contact}</Detail> : null}
      {entry.fields.map((field) => (
        <Detail key={field.labelKey} label={translateOr(t, field.labelKey, field.label)}>
          {fieldValue(t, field)}
        </Detail>
      ))}
      {entry.comments.map((comment, index) => (
        <Detail key={`comment-${index}`} label={translateOr(t, "WF_COMMON_COMMENTS", "Comments")}>
          {comment}
        </Detail>
      ))}
      {entry.documents.length ? (
        <Detail label={translateOr(t, "IM_DOCUMENTS", "Documents")}>
          <ul className="mt-1 space-y-3">
            {entry.documents.map((document) => (
              <DocumentRow key={document.url} document={document} />
            ))}
          </ul>
        </Detail>
      ) : null}
    </dl>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <dt className="text-body-9 text-neutral-700">{label}</dt>
      <dd className="text-body-10 text-neutral-950 wrap-anywhere">{children}</dd>
    </div>
  );
}

function DocumentRow({ document }: { document: TimelineDocument }) {
  const { t } = useTranslate();
  const [downloading, setDownloading] = useState(false);
  // The file's own extension (MP4, PNG, PDF); "VIDEO" used to be cut to "VIDE" in the badge.
  const extension = getUrlExtension(document.name, document.kind === "video" ? "mp4" : "").toUpperCase();
  const label = `${translateOr(t, "CS_COMMON_DOWNLOAD", "Download")} ${document.name}`;
  const iconClass = "shrink-0 text-neutral-500 hover:text-primary-500";

  // Videos are saved, never played in the app (micro-ui); a cross-origin link would just open the player.
  const saveVideo = () => {
    setDownloading(true);
    downloadFile(document.url, document.name)
      .catch((error: unknown) => console.error("Video download failed", error))
      .finally(() => setDownloading(false));
  };

  return (
    <li className="flex items-center gap-3">
      <span className="relative flex size-10 shrink-0 items-center justify-center text-neutral-400">
        <File className="size-10" strokeWidth={1} aria-hidden="true" />
        {extension ? (
          <span className="absolute bottom-1 left-0 rounded-sm bg-warning-100 px-1 text-[9px] leading-tight font-semibold text-neutral-25">
            {extension.slice(0, 4)}
          </span>
        ) : null}
      </span>
      <span className="min-w-0 text-body-9 text-neutral-700 wrap-anywhere">{document.name}</span>
      {document.kind === "video" ? (
        <button
          type="button"
          onClick={saveVideo}
          disabled={downloading}
          aria-busy={downloading}
          aria-label={label}
          className={`${iconClass} cursor-pointer disabled:cursor-wait disabled:opacity-60`}
        >
          {downloading ? (
            <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="size-4" aria-hidden="true" />
          )}
        </button>
      ) : (
        <a href={document.url} target="_blank" rel="noreferrer" download aria-label={label} className={iconClass}>
          <Download className="size-4" aria-hidden="true" />
        </a>
      )}
    </li>
  );
}
