import { translateOr, useTranslate } from "@/shared";
import { cn } from "@/ui";
import { CheckCircle2, FileText, Image, PlayCircle, Plus, Trash2, Video, XCircle } from "lucide-react";
import { useId, useRef } from "react";
import { UPLOAD_LIMITS, type UploadKind } from "../../constants/create-ticket";
import type { TicketUpload, useTicketUploads } from "../../hooks/use-ticket-uploads";
import { formatFileSize } from "../../utils/file";

interface UploadFieldProps {
  kind: UploadKind;
  label: string;
  /** Shown in the dashed drop box while nothing is uploaded. */
  emptyText: string;
  hint: string;
  required?: boolean;
  uploads: ReturnType<typeof useTicketUploads>;
}

const KIND_ICON = { image: Image, video: Video, fir: FileText } as const;

/** One upload area of step 3: a dashed box to start, then a card per file and an "Add" tile. */
export function UploadField({ kind, label, emptyText, hint, required, uploads }: UploadFieldProps) {
  const { t } = useTranslate();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const limits = UPLOAD_LIMITS[kind];
  const mine = uploads.uploads.filter((upload) => upload.kind === kind);
  const canAdd = mine.length < limits.maxFiles;
  const error = uploads.errors[kind];

  const openPicker = () => inputRef.current?.click();

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-body-10 text-neutral-950">
        {label}
        {required ? <span className="text-failure-100"> *</span> : null}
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

      {mine.length === 0 ? (
        <button
          type="button"
          onClick={openPicker}
          className="flex h-24 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-neutral-300 text-body-12 text-neutral-700 hover:border-primary-500 hover:bg-primary-50"
        >
          <span className="flex size-7 items-center justify-center rounded-full bg-primary-50 text-primary-500">
            {kind === "video" ? <PlayCircle className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
          </span>
          {emptyText}
        </button>
      ) : (
        <div className="space-y-3">
          {mine.map((upload) => (
            <UploadCard key={upload.id} upload={upload} onRemove={() => uploads.remove(upload.id)} />
          ))}
          {canAdd ? (
            <button
              type="button"
              onClick={openPicker}
              className="flex size-14 cursor-pointer flex-col items-center justify-center rounded-md border border-neutral-300 text-body-13 text-primary-500 hover:bg-primary-50"
            >
              <Plus className="size-4" aria-hidden="true" />
              {translateOr(t, "IM_ADD", "Add")}
            </button>
          ) : null}
        </div>
      )}

      <p className="text-body-12 text-neutral-500">{hint}</p>
      {error ? (
        <p role="alert" className="text-body-12 text-failure-100">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function UploadCard({ upload, onRemove }: { upload: TicketUpload; onRemove: () => void }) {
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
          <button
            type="button"
            onClick={onRemove}
            aria-label={`${translateOr(t, "IM_REMOVE_FILE", "Remove")} ${upload.file.name}`}
            className="shrink-0 cursor-pointer text-neutral-400 hover:text-failure-100"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
        <p className="flex flex-wrap items-center gap-2 text-body-12 text-neutral-500">
          <span>{size}</span>
          <span aria-hidden="true">|</span>
          {status}
        </p>
        <div className="flex items-center gap-2">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-neutral-100">
            <div
              className={cn(
                "h-full rounded-full",
                upload.status === "failed" ? "w-full bg-failure-100" : "bg-primary-500",
                upload.status === "uploading" && "w-1/2 animate-pulse",
                upload.status === "done" && "w-full",
              )}
            />
          </div>
          <span className="text-body-12 text-neutral-700">{upload.status === "done" ? "100%" : ""}</span>
        </div>
      </div>
    </div>
  );
}
