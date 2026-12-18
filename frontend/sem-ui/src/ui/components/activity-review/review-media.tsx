import { Download, FileText, Loader2Icon } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/ui/components/ui/dialog";
import type { LabeledValue } from "./labeled-value-group";

export interface ReviewImage {
  url: string;
  /** Facts shown under the full-size photo, e.g. the asset's serial number. */
  caption?: LabeledValue[];
}

interface ImageThumbnailGridProps {
  images: ReviewImage[];
  /** Names each photo for screen readers: "<label> 1", "<label> 2", … */
  label: string;
}

/** Photo thumbnails; one opens full size in a viewer over the page. */
export function ImageThumbnailGrid({ images, label }: ImageThumbnailGridProps) {
  const [openIndex, setOpenIndex] = useState<number>();
  const open = openIndex === undefined ? undefined : images[openIndex];

  if (!images.length) {
    return null;
  }

  return (
    <>
      <ul className="flex flex-wrap gap-3">
        {images.map((image, index) => (
          <li key={`${image.url}-${index}`}>
            <button
              type="button"
              onClick={() => setOpenIndex(index)}
              aria-label={`${label} ${index + 1}`}
              className="block size-28 cursor-pointer overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50 outline-none focus-visible:ring-2 focus-visible:ring-primary-100"
            >
              <img src={image.url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={Boolean(open)} onOpenChange={(next) => (!next ? setOpenIndex(undefined) : undefined)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto rounded-[24px] bg-neutral-25 p-6 sm:max-w-[760px]">
          <DialogTitle className="text-body-8 text-neutral-950">
            {openIndex === undefined ? label : `${label} ${openIndex + 1}`}
          </DialogTitle>
          <DialogDescription className="sr-only">{label}</DialogDescription>
          {open ? (
            <>
              <img src={open.url} alt="" className="max-h-[70dvh] w-full rounded-lg object-contain" />
              {open.caption?.length ? (
                <dl className="space-y-2 rounded-lg bg-neutral-50 px-4 py-3">
                  {open.caption.map((fact) => (
                    <div key={fact.label} className="flex justify-between gap-4">
                      <dt className="text-body-10 text-neutral-950">{fact.label}</dt>
                      <dd className="text-right text-body-9 text-neutral-950 wrap-anywhere">{fact.value}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

export interface ReviewFileLink {
  url: string;
  name: string;
  /** Human-readable, e.g. "1.2 MB". */
  size?: string;
}

interface VideoTileProps {
  video: ReviewFileLink;
  downloadLabel: string;
}

/** A video with its player, name and size; the name downloads it. */
export function VideoTile({ video, downloadLabel }: VideoTileProps) {
  return (
    <div className="w-60 space-y-2 rounded-lg border border-neutral-200 bg-neutral-25 p-3">
      <video src={video.url} controls preload="metadata" className="aspect-video w-full rounded-md bg-neutral-950" />
      <a
        href={video.url}
        target="_blank"
        rel="noreferrer"
        download={video.name}
        aria-label={`${downloadLabel} ${video.name}`}
        className="flex items-center gap-2 text-primary-500 hover:underline"
      >
        <Download className="size-4 shrink-0" aria-hidden="true" />
        <span className="min-w-0 truncate text-body-10">{video.name}</span>
        {video.size ? <span className="shrink-0 text-body-12 text-neutral-500">{video.size}</span> : null}
      </a>
    </div>
  );
}

interface DocumentTileProps {
  file: ReviewFileLink;
  downloadLabel: string;
  /**
   * Saves the file under its shown name. Without it the tile links to the file, which the browser
   * opens or saves under the storage name.
   */
  onDownload?: () => void;
  downloading?: boolean;
}

/** A document with its name and size, opened from the name and saved from the download icon. */
export function DocumentTile({ file, downloadLabel, onDownload, downloading = false }: DocumentTileProps) {
  return (
    <div className="flex w-80 max-w-full items-center gap-3 rounded-lg border border-neutral-200 bg-neutral-25 p-3">
      <FileText className="size-8 shrink-0 text-primary-500" strokeWidth={1.5} aria-hidden="true" />
      <a href={file.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 hover:underline">
        <span className="block truncate text-body-10 text-neutral-950" title={file.name}>
          {file.name}
        </span>
        {file.size ? <span className="block text-body-12 text-neutral-500">{file.size}</span> : null}
      </a>
      {onDownload ? (
        <button
          type="button"
          onClick={onDownload}
          disabled={downloading}
          aria-busy={downloading}
          aria-label={`${downloadLabel} ${file.name}`}
          title={downloadLabel}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-primary-500 hover:bg-primary-50 disabled:cursor-wait disabled:opacity-60"
        >
          {downloading ? (
            <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="size-4" aria-hidden="true" />
          )}
        </button>
      ) : (
        <a
          href={file.url}
          target="_blank"
          rel="noreferrer"
          download={file.name}
          aria-label={`${downloadLabel} ${file.name}`}
          title={downloadLabel}
          className="flex size-8 shrink-0 items-center justify-center rounded-md text-primary-500 hover:bg-primary-50"
        >
          <Download className="size-4" aria-hidden="true" />
        </a>
      )}
    </div>
  );
}
