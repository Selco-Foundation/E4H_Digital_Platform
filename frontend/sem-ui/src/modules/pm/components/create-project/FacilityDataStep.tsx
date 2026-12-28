import { fillPlaceholders, saveFile, translateOr, useTranslate } from "@/shared";
import {
  Button,
  cn,
  DownloadIcon,
  FileSpreadsheetIcon,
  FormSectionCard,
  TriangleAlertIcon,
  UploadIcon,
  XIcon,
} from "@/ui";
import { useRef, useState, type DragEvent } from "react";
import type { IngestedFile } from "../../types/project";
import { FACILITY_DATA_FILE_TYPES } from "../../utils/project-wizard";
import { STEP_TITLE_CLASS } from "./step-styles";

interface FacilityDataStepProps {
  onDownloadTemplate: () => void;
  downloading?: boolean;
  /** A file of an accepted type was picked or dropped. */
  onUpload: (file: File) => void;
  /** A file of another type was picked or dropped. */
  onInvalidFile: () => void;
  uploading?: boolean;
  /** What the service sent back for the last upload: marked rows when some failed. */
  file: IngestedFile | null;
  onRemove: () => void;
  /** A draft project needs its facilities before it can be submitted. */
  required?: boolean;
  /** The file types the template may come back as; a field plan's takes only .xlsx. */
  fileTypes?: string[];
  /** Step and upload headings when the step is a field plan's rather than a project's. */
  text?: { title: string; description: string; uploadTitle: string; uploadDescription: string };
}

function hasAcceptedType(file: File, fileTypes: string[]) {
  const name = file.name.toLowerCase();
  return fileTypes.some((extension) => name.endsWith(extension));
}

/** Download the template with the project's (or field plan's) places in it, fill it in, upload it back. */
export function FacilityDataStep({
  onDownloadTemplate,
  downloading = false,
  onUpload,
  onInvalidFile,
  uploading = false,
  file,
  onRemove,
  required = false,
  fileTypes = FACILITY_DATA_FILE_TYPES,
  text,
}: Readonly<FacilityDataStepProps>) {
  const { t } = useTranslate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const busy = downloading || uploading;

  function pick(picked: File | undefined) {
    if (!picked) return;
    if (hasAcceptedType(picked, fileTypes)) onUpload(picked);
    else onInvalidFile();
  }

  function drop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault();
    setDragging(false);
    if (!busy) pick(event.dataTransfer.files?.[0]);
  }

  const browse = () => inputRef.current?.click();

  return (
    <FormSectionCard
      icon={FileSpreadsheetIcon}
      title={text?.title ?? translateOr(t, "PM_CREATE_PROJECT_HEAD_FACILITY_DATA", "Facility Data")}
      description={
        text?.description ??
        translateOr(t, "ES_PM_FACILITY_DATA_DESC", "Download the facility template, fill it in, and upload it back")
      }
      titleClassName={STEP_TITLE_CLASS}
      action={
        <Button type="button" variant="outline" size="sm" onClick={onDownloadTemplate} disabled={busy} loading={downloading}>
          <DownloadIcon className="size-4" aria-hidden="true" />
          {translateOr(t, "PM_ACTION_DOWNLOAD_TEMPLATE", "Download Template")}
        </Button>
      }
    >
      <div className="space-y-6">
        <section className="space-y-3">
          <div className="space-y-1">
            <h3 className={STEP_TITLE_CLASS}>
              {text?.uploadTitle ??
                translateOr(t, "PM_CREATE_PROJECT_HEAD_UPLOAD_FACILITY_DATA", "Upload Facility Data")}
              {required ? (
                <>
                  <span className="text-destructive" aria-hidden="true">*</span>
                  <span className="sr-only"> (required)</span>
                </>
              ) : null}
            </h3>
            <p className="text-body-9 text-muted-foreground">
              {text?.uploadDescription ??
                translateOr(
                  t,
                  "PM_CREATE_PROJECT_HEAD_UPLOAD_FACILITY_DATA_DESC",
                  "Upload the filled-in template. Every row is checked before any facility is added.",
                )}
            </p>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={browse}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={drop}
            className={cn(
              "flex min-h-[140px] w-full flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-input bg-card px-4 py-6 text-center transition-colors hover:border-primary-500 disabled:cursor-not-allowed disabled:opacity-60",
              dragging && "border-primary-500 bg-primary-50",
            )}
          >
            <UploadIcon className="size-11 text-neutral-950" strokeWidth={2.5} aria-hidden="true" />
            <span className="text-body-9 text-muted-foreground">
              {uploading ? (
                translateOr(t, "ES_PM_UPLOADING", "Uploading...")
              ) : (
                <>
                  {translateOr(t, "CORE_COMMON_DRAG_AND_DROP_OR", "Drag and drop your file or")}{" "}
                  {translateOr(t, "CORE_COMMON_BROWSE_IN_MY_FILES", "Browse in my files")}
                </>
              )}
            </span>
            <span className="text-xs text-muted-foreground">{fileTypes.join(", ")}</span>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept={fileTypes.join(",")}
            className="hidden"
            data-testid="facility-data-input"
            onChange={(event) => {
              pick(event.target.files?.[0]);
              // Cleared so picking the same file again still uploads it.
              event.target.value = "";
            }}
          />

          {file ? (
            <div className="flex flex-col gap-3 rounded-lg border border-border bg-neutral-50 p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3">
                <FileSpreadsheetIcon className="size-6 shrink-0 text-primary-600" aria-hidden="true" />
                <span className="truncate text-body-9 font-medium text-foreground">{file.name}</span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={browse} disabled={busy}>
                  <UploadIcon className="size-4" aria-hidden="true" />
                  {translateOr(t, "CORE_COMMON_RE_UPLOAD", "Re-upload")}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => saveFile(file.data, file.name)}>
                  <DownloadIcon className="size-4" aria-hidden="true" />
                  {translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={onRemove}
                  disabled={busy}
                  aria-label={translateOr(t, "ES_PM_REMOVE_FILE", "Remove file")}
                >
                  <XIcon className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}

          {file && file.errorCount > 0 ? (
            <div role="alert" className="flex items-start gap-2 rounded-lg border border-failure-100 bg-failure-50 p-3">
              <TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-failure-100" aria-hidden="true" />
              <p className="text-body-9 text-failure-100">
                {fillPlaceholders(
                  translateOr(
                    t,
                    "ES_PM_FACILITIES_FAILED_VALIDATION",
                    "{{count}} health facilities failed validation. Download the file to see what to fix, then upload it again.",
                  ),
                  { count: String(file.errorCount) },
                )}
              </p>
            </div>
          ) : null}
        </section>
      </div>
    </FormSectionCard>
  );
}
