import { saveBlob, translateOr, useTranslate } from "@/shared";
import {
  Button,
  DownloadIcon,
  FileTypeIcon,
  FormSectionCard,
  INFO_CARD,
  SubmittingOverlay,
  Trash2Icon,
  UploadIcon,
  toast,
} from "@/ui";
import { useRef, useState } from "react";
import { BULK_UPLOAD_FILE_TYPES } from "../../constants/config";
import { useBulkAddFacilities, type BulkAddResult } from "../../hooks/use-facility-files";
import type { NamedFile } from "../../utils/files";
import { FileDropBox } from "./FileDropBox";

/** Uploads a filled-in template: adds its facilities, or gives it back with the mistakes marked. */
export function UploadFacilitiesCard({ isOnmReady }: { isOnmReady: boolean }) {
  const { t } = useTranslate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [returned, setReturned] = useState<{ file: NamedFile; errorCount: number } | null>(null);
  const [typeError, setTypeError] = useState("");
  const upload = useBulkAddFacilities();

  const showResult = (result: BulkAddResult) => {
    if (result.outcome === "wrongTemplate") {
      toast.error(
        translateOr(t, "FACILITY_DATA_UPLOAD_TEMPLATE_ERROR", "This file doesn't match the facility template"),
      );
      return;
    }
    if (result.outcome === "added") {
      toast.success(translateOr(t, "FACILITY_DATA_UPLOAD_SUCCESS", "Facilities added successfully"));
    }
    setReturned({ file: result.file, errorCount: result.outcome === "invalidRows" ? result.errorCount : 0 });
  };

  const handleFile = (file: File) => {
    setReturned(null);
    if (!BULK_UPLOAD_FILE_TYPES.some((extension) => file.name.toLowerCase().endsWith(extension))) {
      const allowed = translateOr(t, "CUSTOM_FILE_UPLOAD_ALLOWED_TYPES", "Allowed file types are");
      setTypeError(`${allowed} ${BULK_UPLOAD_FILE_TYPES.join(", ")}`);
      return;
    }
    setTypeError("");
    upload.mutate(
      { file, isOnmReady },
      {
        onSuccess: showResult,
        onError: () => {
          toast.error(translateOr(t, "FACILITY_DATA_UPLOAD_ERROR", "Failed to upload the facility data"));
        },
      },
    );
  };

  return (
    <FormSectionCard
      {...INFO_CARD}
      title={translateOr(t, "PM_CREATE_PROJECT_HEAD_UPLOAD_FACILITY_DATA", "Upload Facility Data")}
      description={translateOr(
        t,
        "PM_CREATE_PROJECT_HEAD_UPLOAD_FACILITY_DATA_DESC",
        "Fill in the template and upload it here.",
      )}
    >
      <div className="space-y-4">
        <FileDropBox inputRef={inputRef} accept={BULK_UPLOAD_FILE_TYPES} onFile={handleFile} />
        {typeError ? (
          <p role="alert" className="text-body-9 text-destructive">
            {typeError}
          </p>
        ) : null}
        {returned ? (
          <>
            <ReturnedFile
              file={returned.file}
              onReplace={() => inputRef.current?.click()}
              onRemove={() => setReturned(null)}
            />
            {returned.errorCount ? (
              <p role="alert" className="text-body-9 text-destructive">
                {returned.errorCount}{" "}
                {translateOr(t, "HEALTH_FACILITIES_VALIDATION_FAILED", "facilities failed validation")}
              </p>
            ) : null}
          </>
        ) : null}
      </div>
      <SubmittingOverlay
        open={upload.isPending}
        title={translateOr(t, "CORE_COMMON_LOADING", "Loading...")}
        description={upload.variables?.file.name ?? ""}
      />
    </FormSectionCard>
  );
}

interface ReturnedFileProps {
  file: NamedFile;
  onReplace: () => void;
  onRemove: () => void;
}

/** The file the API sent back: what it added, or the upload with its mistakes marked. */
function ReturnedFile({ file, onReplace, onRemove }: ReturnedFileProps) {
  const { t } = useTranslate();
  const extension = (file.name.split(".").pop() ?? "").slice(0, 4).toUpperCase();

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-sm border border-neutral-300 bg-neutral-25 p-4">
      <FileTypeIcon label={extension} />
      <span className="min-w-0 flex-1 text-body-10 wrap-anywhere text-neutral-600">{file.name}</span>
      <div className="flex items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={onReplace}>
          <UploadIcon aria-hidden="true" />
          {translateOr(t, "CORE_COMMON_RE_UPLOAD", "Re-upload")}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => saveBlob(file.data, file.name)}>
          <DownloadIcon aria-hidden="true" />
          {translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")}
        </Button>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`${translateOr(t, "ES_COMMON_REMOVE", "Remove")} ${file.name}`}
          className="cursor-pointer text-neutral-400 hover:text-destructive"
        >
          <Trash2Icon className="size-5" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
