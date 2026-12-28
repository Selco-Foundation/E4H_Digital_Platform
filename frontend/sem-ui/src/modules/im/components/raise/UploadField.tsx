import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { CheckCircle2, FileText, Image, PlayCircle, Plus, RotateCw, Trash2, Upload, Video, XCircle, type LucideIcon } from "lucide-react";
import { useId, useRef } from "react";
import { UPLOAD_LIMITS, type UploadKind } from "../../constants/create-ticket";
import type { TicketUpload, useTicketUploads } from "../../hooks/use-ticket-uploads";
import { formatFileSize } from "../../utils/file";

interface UploadFieldProps {
  kind: UploadKind;
  label: string;
  /** Shown in the dashed drop box while nothing is uploaded. */
  emptyText: string;
  /** Limits shown under the field. The wizard leaves it out, as the Figma has none. */
  hint?: string;
  required?: boolean;
  uploads: ReturnType<typeof useTicketUploads>;
  /** The drop box's icon; Ticket Summary's dialogs show a camera or files icon. */
  emptyIcon?: LucideIcon;
}

const KIND_ICON = { image: Image, video: Video, fir: FileText, document: FileText } as const;

/** One upload area of step 3: a dashed box to start, then a card per file and an "Add" tile. */
export function UploadField({ kind, label, emptyText, hint, required, uploads, emptyIcon }: UploadFieldProps) {
  const { t } = useTranslate();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const limits = uploads.limits?.[kind] ?? UPLOAD_LIMITS[kind];
  const mine = uploads.uploads.filter((upload) => upload.kind === kind);
  const canAdd = mine.length < limits.maxFiles;
  const error = uploads.errors[kind];

  const openPicker = () => inputRef.current?.click();
  // Ticket Summary's dialogs keep the drop box on phones too.
  const compactOnPhone = !emptyIcon;

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-body-10 text-neutral-950">
        {label}
        {required ? <span className="ml-[3px] text-failure-100">*</span> : null}
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={limits.accept}
        multiple={kind !== "video"}
        className="sr-only"
        onChange={(event) => {
          uploads.add(kind, Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />

      {/* Phones (wizard only): a file-input style row with an add button, as the mobile step 3 frame. */}
      {compactOnPhone && canAdd ? (
        <div className="flex items-center gap-2 md:hidden">
          {/* Tapping the box opens the picker too; the button beside it is the accessible control. */}
          <div
            aria-hidden="true"
            onClick={openPicker}
            className="flex h-9 min-w-0 flex-1 cursor-pointer items-center rounded-md border border-neutral-300 bg-neutral-25 px-3 text-body-9 text-neutral-500"
          >
            <span className="truncate">
              {mine.length ? translateOr(t, "IM_ADD", "Add") : translateOr(t, "IM_NO_FILE_SELECTED", "No file selected")}
            </span>
          </div>
          <button
            type="button"
            onClick={openPicker}
            aria-label={`${translateOr(t, "IM_ADD", "Add")} ${label}`}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md border border-primary-500 text-primary-500 hover:bg-primary-50"
          >
            {kind === "image" ? <Plus className="size-4" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
          </button>
        </div>
      ) : null}

      {mine.length === 0 ? (
        <button
          type="button"
          onClick={openPicker}
          className={cn(
            "flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-300 text-neutral-700 hover:border-primary-500 hover:bg-primary-50",
            emptyIcon ? "h-32 gap-3 text-body-9 text-neutral-950" : "h-[120px] text-body-9 text-neutral-950",
            // After "flex" so tailwind-merge keeps "hidden" on phones.
            compactOnPhone && "hidden md:flex",
          )}
        >
          {emptyIcon ? (
            <EmptyIcon icon={emptyIcon} />
          ) : (
            <span className="flex size-[42px] items-center justify-center rounded-full bg-primary-50 text-primary-500">
              {kind === "video" ? <PlayCircle className="size-5" aria-hidden="true" /> : <Plus className="size-5" aria-hidden="true" />}
            </span>
          )}
          {emptyText}
        </button>
      ) : (
        <div className="space-y-3">
          {mine.map((upload) => (
            <UploadCard
              key={upload.id}
              upload={upload}
              onRemove={() => uploads.remove(upload.id)}
              onRetry={() => uploads.retry(upload.id)}
            />
          ))}
          {canAdd ? (
            <button
              type="button"
              onClick={openPicker}
              className={cn(
                "size-[54px] cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-neutral-300 text-body-13 text-primary-500 hover:bg-primary-50",
                compactOnPhone ? "hidden md:flex" : "flex",
              )}
            >
              <Plus className="size-4" aria-hidden="true" />
              {translateOr(t, "IM_ADD", "Add")}
            </button>
          ) : null}
        </div>
      )}

      {hint ? <p className="text-body-12 text-neutral-500">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-body-12 text-failure-100">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function EmptyIcon({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span className="flex size-10 items-center justify-center rounded-full border border-primary-100 bg-primary-50 text-primary-500">
      <Icon className="size-5" aria-hidden="true" />
    </span>
  );
}

function UploadCard({ upload, onRemove, onRetry }: { upload: TicketUpload; onRemove: () => void; onRetry: () => void }) {
  const { t } = useTranslate();
  const Icon = KIND_ICON[upload.kind];
  const size = formatFileSize(upload.file.size);

  let status;
  if (upload.status === "done") {
    status = (
      <span className="inline-flex items-center gap-1 text-success-100">
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
        {translateOr(t, "IM_UPLOAD_COMPLETE", "Complete")}
      </span>
    );
  } else if (upload.status === "failed") {
    status = (
      <span className="inline-flex items-center gap-1 text-failure-100">
        <XCircle className="size-3.5" aria-hidden="true" />
        {translateOr(t, "IM_UPLOAD_FAILED", "Failed")}
      </span>
    );
  } else {
    status = <span className="text-neutral-500">{translateOr(t, "IM_UPLOADING", "Uploading…")}</span>;
  }

  return (
    <div className="flex items-start gap-3 rounded-lg border border-neutral-200 bg-neutral-25 p-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-warning-100/15 text-warning-100">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <p className="truncate text-body-10 text-neutral-950">{upload.file.name}</p>
          <div className="flex shrink-0 items-center gap-2">
            {upload.status === "failed" ? (
              <button
                type="button"
                onClick={onRetry}
                aria-label={`${translateOr(t, "IM_UPLOAD_RETRY", "Retry")} ${upload.file.name}`}
                className="cursor-pointer text-neutral-400 hover:text-primary-500"
              >
                <RotateCw className="size-4" aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={onRemove}
              aria-label={`${translateOr(t, "IM_REMOVE_FILE", "Remove")} ${upload.file.name}`}
              className="cursor-pointer text-neutral-400 hover:text-failure-100"
            >
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <p className="flex flex-wrap items-center gap-2 text-body-12 text-neutral-500">
          {/* "200 KB of 200 KB" once it is up, as in the Figma. */}
          <span>
            {upload.status === "done"
              ? `${size} ${translateOr(t, "IM_FILE_SIZE_OF", "of")} ${size}`
              : size}
          </span>
          <span aria-hidden="true">|</span>
          {status}
        </p>
        <div className="flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-neutral-100">
            {/* The width changes with every progress event, so it is a style, not a Tailwind class. */}
            <div
              className={cn(
                "h-full rounded-full transition-[width]",
                upload.status === "failed" ? "bg-failure-100" : "bg-primary-500",
              )}
              style={{ width: `${upload.status === "uploading" ? upload.progress : 100}%` }}
            />
          </div>
          <span className="text-body-12 text-neutral-700">
            {upload.status === "failed" ? "" : `${upload.status === "done" ? 100 : upload.progress}%`}
          </span>
        </div>
      </div>
    </div>
  );
}
