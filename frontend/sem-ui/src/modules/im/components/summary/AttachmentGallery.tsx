import { translateOr, useTranslate } from "@/shared";
import { FileText, Play } from "lucide-react";
import { getAttachmentKind, getFileName } from "../../utils/file";

interface AttachmentGalleryProps {
  images: string[];
  videos: Array<{ master?: string | null; original?: string | null }>;
}

// 156px with 8px corners and no frame, as in the Figma.
const TILE = "relative block size-36 shrink-0 overflow-hidden rounded-lg bg-neutral-50 md:size-[156px]";

/** The photos, files and videos sent with the ticket, as tiles that open full size in a new tab. */
export function AttachmentGallery({ images, videos }: AttachmentGalleryProps) {
  const { t } = useTranslate();
  const attachment = translateOr(t, "CS_COMMON_ATTACHMENT", "Attachment");
  const playable = videos
    .map((video) => video.original ?? video.master)
    .filter((url): url is string => Boolean(url));

  if (!images.length && !playable.length) {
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
      {playable.map((src, index) => {
        const label = `${translateOr(t, "CS_TICKET_VIDEO_NAME", "Video")} ${index + 1}`;
        return (
          <li key={src}>
            <a href={src} target="_blank" rel="noreferrer" aria-label={label} className={TILE}>
              <video src={src} preload="metadata" muted playsInline className="size-full bg-neutral-950 object-contain" />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex size-10 items-center justify-center rounded-full bg-neutral-950/70 text-neutral-25">
                  <Play className="size-5" aria-hidden="true" />
                </span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
