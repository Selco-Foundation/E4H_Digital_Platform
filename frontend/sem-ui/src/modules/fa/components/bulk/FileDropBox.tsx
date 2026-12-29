import { translateOr, useTranslate } from "@/shared";
import { UploadIcon, cn } from "@/ui";
import { useState, type RefObject } from "react";

interface FileDropBoxProps {
  /** Lets the parent open the file picker too. */
  inputRef: RefObject<HTMLInputElement | null>;
  /** File extensions, e.g. ".xlsx". */
  accept: string[];
  onFile: (file: File) => void;
}

/** A dashed box that takes one file, dropped on it or picked. Looks like im's upload box. */
export function FileDropBox({ inputRef, accept, onFile }: FileDropBoxProps) {
  const { t } = useTranslate();
  const [isDragging, setIsDragging] = useState(false);
  const browse = translateOr(t, "CORE_COMMON_BROWSE_IN_MY_FILES", "Browse in my files");

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        aria-label={browse}
        accept={accept.join(",")}
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Emptied so that picking the same file again, once corrected, is noticed.
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragOver={(event) => {
          event.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          const file = event.dataTransfer.files[0];
          if (file) onFile(file);
        }}
        className={cn(
          "flex h-[120px] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-sm border border-dashed border-neutral-300 px-4 text-body-9 text-neutral-950 hover:border-primary-500 hover:bg-primary-50",
          isDragging && "border-primary-500 bg-primary-50",
        )}
      >
        <span className="flex size-10 items-center justify-center rounded-full border border-primary-100 bg-primary-50 text-primary-600">
          <UploadIcon strokeWidth={1.5} aria-hidden="true" />
        </span>
        <span>
          {translateOr(t, "CORE_COMMON_DRAG_AND_DROP_OR", "Drag and drop your file or")}{" "}
          <span className="text-primary-500 underline">{browse}</span>
        </span>
      </button>
    </>
  );
}
