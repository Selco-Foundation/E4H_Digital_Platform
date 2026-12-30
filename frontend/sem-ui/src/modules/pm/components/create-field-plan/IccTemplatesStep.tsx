import { translateOr, useTranslate } from "@/shared";
import {
  Button,
  DownloadArrowIcon,
  FileField,
  FileSpreadsheetIcon,
  FormSectionCard,
  InfoIcon,
  RectificationBadge,
  Skeleton,
  Trash2Icon,
} from "@/ui";
import { useId, type ReactNode } from "react";
import type { IccRow, IccRowUpload } from "../../types/field-plan";
import { capacityLabel, FIELD_PLAN_FILE_TYPES, iccRowFileName, isIccRowComplete } from "../../utils/field-plan-wizard";
import { STEP_TITLE_CLASS } from "../create-project/step-styles";

interface IccTemplatesStepProps {
  rows: IccRow[];
  /** What happened to each row's file in this visit, by row key. */
  uploads: Readonly<Record<string, IccRowUpload>>;
  loading?: boolean;
  /** A scheduled plan's templates can't change any more. */
  locked?: boolean;
  /** Next was pressed with rows left incomplete: they are marked. */
  showMissing?: boolean;
  uploadingKey?: string;
  downloadingKey?: string;
  onUpload: (row: IccRow, file: File) => void;
  onDownloadTemplate: (row: IccRow) => void;
  onRemove: (row: IccRow) => void;
  onDownloadErrors: (row: IccRow) => void;
}

/** The style guide's Input Field in its disabled state, holding a value that can't be edited. */
function ReadOnlyField({ label, children }: Readonly<{ label: string; children: ReactNode }>) {
  const labelId = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span id={labelId} className="text-body-10 text-neutral-400">
        {label}
      </span>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex h-9 min-w-0 items-center gap-2 rounded-sm border border-input bg-neutral-25 px-3 py-2 text-body-9 text-neutral-400"
      >
        {children}
      </div>
    </div>
  );
}

/** Step 3: for each system the plan installs, its ICC template, filled in and checked. */
export function IccTemplatesStep({
  rows,
  uploads,
  loading = false,
  locked = false,
  showMissing = false,
  uploadingKey,
  downloadingKey,
  onUpload,
  onDownloadTemplate,
  onRemove,
  onDownloadErrors,
}: Readonly<IccTemplatesStepProps>) {
  const { t } = useTranslate();
  const busy = Boolean(uploadingKey);

  let body: ReactNode;
  if (loading) {
    body = <Skeleton className="h-40 w-full" />;
  } else if (rows.length === 0) {
    body = (
      <p className="text-body-9 text-muted-foreground">
        {translateOr(
          t,
          "ES_PM_ICC_NO_SYSTEMS",
          "No systems were found in the facility data. Go back and upload the facility data first.",
        )}
      </p>
    );
  } else {
    body = (
      <ul className="divide-y divide-border">
        {rows.map((row) => {
          const upload = uploads[row.key];
          const fileName = iccRowFileName(row, upload);
          const errorFile = upload?.errorFile;
          const missing = showMissing && !errorFile && !isIccRowComplete(row, upload);
          const messageId = `icc-${row.key}-message`;
          return (
            <li
              key={row.key}
              className="grid gap-4 py-4 first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)] md:items-start"
            >
              <ReadOnlyField label={translateOr(t, "ICC_SYSTEM_TYPE", "System Type")}>
                <span className="min-w-0 truncate" title={row.systemTypeName}>
                  {row.systemTypeName}
                </span>
                {row.isRectification ? <RectificationBadge /> : null}
              </ReadOnlyField>
              <ReadOnlyField label={translateOr(t, "ICC_TOTAL_SYSTEM_CAPACITY", "Total System Capacity")}>
                <span className="truncate">{capacityLabel(row.capacity)}</span>
              </ReadOnlyField>
              <div className="min-w-0 space-y-1">
                <div className="flex items-end gap-1">
                  <div className="min-w-0 flex-1">
                    <FileField
                      label={
                        fileName
                          ? translateOr(t, "ICC_PRE_FILLING_TEMPLATE", "Pre-filling Template")
                          : translateOr(t, "ICC_UPLOAD_PRE_FILLING_TEMPLATE", "Upload Pre-filling Template")
                      }
                      required={!row.isRectification}
                      fileName={fileName}
                      accept={FIELD_PLAN_FILE_TYPES}
                      placeholder={translateOr(t, "ES_PM_CHOOSE_XLSX_FILE", "Choose an .xlsx file")}
                      disabled={locked || (busy && uploadingKey !== row.key)}
                      uploading={uploadingKey === row.key}
                      invalid={Boolean(errorFile) || missing}
                      describedBy={errorFile || missing ? messageId : undefined}
                      onPick={(file) => onUpload(row, file)}
                    />
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-black"
                    onClick={() => onDownloadTemplate(row)}
                    disabled={downloadingKey === row.key}
                    aria-label={translateOr(t, "ES_PM_DOWNLOAD_ICC_TEMPLATE", "Download template")}
                    title={translateOr(t, "ES_PM_DOWNLOAD_ICC_TEMPLATE", "Download template")}
                  >
                    <DownloadArrowIcon className="size-5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className="text-black"
                    onClick={() => onRemove(row)}
                    disabled={locked || busy || !fileName}
                    aria-label={translateOr(t, "ES_PM_REMOVE_FILE", "Remove file")}
                    title={translateOr(t, "ES_PM_REMOVE_FILE", "Remove file")}
                  >
                    <Trash2Icon className="size-5" aria-hidden="true" />
                  </Button>
                </div>
                {errorFile ? (
                  <p id={messageId} role="alert" className="flex flex-wrap items-center gap-x-2 text-xs text-destructive">
                    <InfoIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {translateOr(
                        t,
                        "PM_ICC_VALIDATION_ERRORS_DOWNLOAD",
                        "Validation errors found. Click download to review the errors.",
                      )}
                    </span>
                    <Button type="button" variant="link" size="xs" className="h-auto px-0" onClick={() => onDownloadErrors(row)}>
                      <DownloadArrowIcon aria-hidden="true" />
                      {translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
                    </Button>
                  </p>
                ) : null}
                {missing ? (
                  <p id={messageId} className="flex items-center gap-1 text-xs text-destructive">
                    <InfoIcon className="size-3.5 shrink-0" aria-hidden="true" />
                    {translateOr(t, "CORE_COMMON_REQUIRED", "Required")}
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <FormSectionCard
      icon={FileSpreadsheetIcon}
      titleClassName={STEP_TITLE_CLASS}
      title={translateOr(t, "ICC_PRE_POPULATION_CONFIGURATION", "ICC Pre-population")}
      description={translateOr(
        t,
        "ES_PM_ICC_DESC",
        "For each system this plan installs, download its ICC template, fill it in and upload it back. Rectification sites don't need one.",
      )}
    >
      <div className="space-y-4">
        {locked ? (
          <p className="flex items-center gap-2 text-body-9 text-muted-foreground">
            <InfoIcon className="size-4 shrink-0" aria-hidden="true" />
            {translateOr(
              t,
              "PRE_FILLING_TEMPLATE_SCHEDULED_ERROR",
              "The field plan is scheduled, so its ICC templates can no longer change.",
            )}
          </p>
        ) : null}
        {body}
      </div>
    </FormSectionCard>
  );
}
