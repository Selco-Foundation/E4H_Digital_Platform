import { translateOr, useTranslate } from "@/shared";
import { Download, FileText, Loader2Icon } from "lucide-react";
import { useState } from "react";
import { downloadFile, getUrlExtension } from "../../utils/download";
import { getAttachmentKind, getFileName } from "../../utils/file";

interface AttachmentGalleryProps {
  images: string[];
  videos: Array<{ master?: string | null; original?: string | null }>;
}

// 156px with 8px corners and no frame, as in the Figma.
const TILE = "relative block size-36 shrink-0 overflow-hidden rounded-lg bg-neutral-50 md:size-[156px]";

/**
 * The photos and files sent with the ticket, as tiles that open full size in a new tab, and its videos,
 * which can only be downloaded, as in micro-ui.
 */
export function AttachmentGallery({ images, videos }: AttachmentGalleryProps) {
  const { t } = useTranslate();
  const attachment = translateOr(t, "CS_COMMON_ATTACHMENT", "Attachment");
  const videoUrls = videos
    .map((video) => video.original ?? video.master)
    .filter((url): url is string => Boolean(url));

  if (!images.length && !videoUrls.length) {
    return <p className="text-body-9 text-neutral-500">{translateOr(t, "IM_NO_ATTACHMENTS", "No attachments")}</p>;
  }

  return (
    <ul className="flex flex-wrap gap-4">
      {images.map((src, index) => (
        <li key={src}>
          <a href={src} target="_blank" rel="noreferrer" aria-label={`${attachment} ${index + 1}`} className={TILE}>
            {getAttachmentKind(src) === "image" ? (
              <img src={src} alt={`${attachment} ${index + 1}`} className="size-full object-cover" />
            ) : (
              <span className="flex size-full flex-col items-center justify-center gap-2 p-3 text-center">
                <FileText className="size-8 text-neutral-500" aria-hidden="true" />
                <span className="line-clamp-2 text-body-12 text-neutral-700 wrap-anywhere">{getFileName(src)}</span>
              </span>
            )}
          </a>
        </li>
      ))}
      {videoUrls.map((src, index) => (
        <li key={src}>
          <VideoCard src={src} name={`${translateOr(t, "CS_TICKET_VIDEO_NAME", "Video")} ${index + 1}`} />
        </li>
      ))}
    </ul>
  );
}

/** A still of the video with its name and a download button; it does not play in the app. */
function VideoCard({ src, name }: { src: string; name: string }) {
  const { t } = useTranslate();
  const [downloading, setDownloading] = useState(false);
  const download = translateOr(t, "CS_COMMON_DOWNLOAD", "Download");

  const save = () => {
    setDownloading(true);
    downloadFile(src, `${name}.${getUrlExtension(src, "mp4")}`)
      .catch((error: unknown) => console.error("Video download failed", error))
      .finally(() => setDownloading(false));
  };

  return (
    <div className="w-36 shrink-0 md:w-[156px]">
      <div className={`${TILE} pointer-events-none`}>
        <video src={src} preload="metadata" muted playsInline tabIndex={-1} className="size-full bg-neutral-950 object-contain" />
      </div>
      <div className="flex items-center justify-between gap-2 pt-2">
        <span className="truncate text-body-10 text-neutral-950">{name}</span>
        <button
          type="button"
          onClick={save}
          disabled={downloading}
          aria-busy={downloading}
          aria-label={`${download} ${name}`}
          title={download}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-primary-500 transition-colors hover:text-primary-700 active:text-primary-800 disabled:cursor-wait"
        >
          {downloading ? (
            <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="size-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
