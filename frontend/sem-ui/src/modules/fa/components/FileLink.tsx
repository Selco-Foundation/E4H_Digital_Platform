import { translateOr, useTranslate } from "@/shared";
import { DownloadIcon, FileTypeIcon } from "@/ui";

interface FileLinkProps {
  url: string;
  name: string;
  /** "" when unknown. */
  size?: string;
}

/** A stored file, opened in a new tab. */
export function FileLink({ url, name, size }: FileLinkProps) {
  const { t } = useTranslate();
  const extension = name.includes(".") ? (name.split(".").pop() ?? "").slice(0, 4).toUpperCase() : "FILE";

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      download={name}
      aria-label={`${translateOr(t, "CORE_COMMON_DOWNLOAD", "Download")} ${name}`}
      className="flex w-full max-w-md items-center gap-3 rounded-sm border border-neutral-300 bg-neutral-25 p-4 hover:border-primary-500"
    >
      <FileTypeIcon label={extension} />
      <span className="min-w-0 flex-1">
        <span className="block text-body-10 wrap-anywhere text-neutral-950">{name}</span>
        {size ? <span className="block text-body-12 text-neutral-500">{size}</span> : null}
      </span>
      <DownloadIcon className="size-4 shrink-0 text-primary-500" aria-hidden="true" />
    </a>
  );
}
