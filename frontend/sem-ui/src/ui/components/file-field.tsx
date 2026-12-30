import { useId, useRef } from "react";
import { translateOr, useTranslate } from "@/shared";
import { cn } from "../lib/utils";
import { Loader2Icon, UploadIcon } from "./icons";

interface FileFieldProps {
  label: string;
  required?: boolean;
  /** The file the field holds, shown as filled; null for none. */
  fileName: string | null;
  /** File types to offer, e.g. [".xlsx"]. */
  accept?: string[];
  onPick: (file: File) => void;
  placeholder?: string;
  disabled?: boolean;
  uploading?: boolean;
  /** Red 2px border: the file failed its checks, or a required file is missing. */
  invalid?: boolean;
  /** Ids of text describing the field, such as its error message. */
  describedBy?: string;
}

/**
 * A one-line file picker drawn as the style guide's Input Field: 14/21 medium label with a red
 * asterisk 2px after it, 4px above a 36px box (8px 12px padding, 4px corners, white fill,
 * Neutral_300 1px border). Empty it shows the placeholder in Neutral_300, filled the file name in
 * Neutral_950; the upload glyph sits in the field's right icon slot.
 *   Selected - border turns Primary_500.
 *   Error    - 2px Failure_100 border.
 *   Disabled - label, text and placeholder in Neutral_400, border unchanged.
 */
export function FileField({
  label,
  required = false,
  fileName,
  accept,
  onPick,
  placeholder,
  disabled = false,
  uploading = false,
  invalid = false,
  describedBy,
}: Readonly<FileFieldProps>) {
  const { t } = useTranslate();
  const inputRef = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const buttonId = useId();
  const blocked = disabled || uploading;
  const text = uploading
    ? translateOr(t, "ES_COMMON_UPLOADING", "Uploading...")
    : (fileName ?? placeholder ?? translateOr(t, "ES_COMMON_CHOOSE_FILE", "Choose file"));

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex gap-0.5">
        <span id={labelId} className={cn("text-body-10", disabled ? "text-neutral-400" : "text-neutral-950")}>
          {label}
        </span>
        {required ? (
          <>
            <span className="text-body-10 text-failure-100" aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </>
        ) : null}
      </div>
      <button
        type="button"
        id={buttonId}
        disabled={blocked}
        aria-labelledby={`${labelId} ${buttonId}`}
        aria-describedby={describedBy}
        aria-busy={uploading || undefined}
        onClick={() => inputRef.current?.click()}
        className={cn(
          "flex h-9 w-full min-w-0 cursor-pointer items-center gap-2 rounded-sm border border-input bg-neutral-25 px-3 py-2 text-left text-body-9 outline-none focus-visible:border-ring disabled:cursor-not-allowed",
          invalid && "border-2 border-destructive focus-visible:border-destructive",
          disabled ? "text-neutral-400" : fileName && !uploading ? "text-neutral-950" : "text-neutral-300",
        )}
      >
        <span className="min-w-0 flex-1 truncate" title={fileName ?? undefined}>
          {text}
        </span>
        {uploading ? (
          <Loader2Icon className="animate-spin text-neutral-400" aria-hidden="true" />
        ) : (
          <UploadIcon className={disabled ? "text-neutral-400" : "text-neutral-950"} aria-hidden="true" />
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        tabIndex={-1}
        accept={accept?.join(",")}
        className="hidden"
        data-testid="file-field-input"
        onChange={(event) => {
          const picked = event.target.files?.[0];
          // Cleared so picking the same file again still reports it.
          event.target.value = "";
          if (picked) onPick(picked);
        }}
      />
    </div>
  );
}
