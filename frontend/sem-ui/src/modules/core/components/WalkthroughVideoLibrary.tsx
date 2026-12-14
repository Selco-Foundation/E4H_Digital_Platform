import { getConfigString, translateOr, useTranslate } from "@/shared";
import { FormSectionCard, PlayIcon, VideoIcon } from "@/ui";
import { WALKTHROUGH_VIDEOS, type WalkthroughVideo } from "../constants/help";

/** The "Walkthrough Video Library" card, shown on the Help page and the home page. */
export function WalkthroughVideoLibrary() {
  const { t } = useTranslate();

  return (
    <FormSectionCard
      icon={VideoIcon}
      title={translateOr(t, "CORE_HELP_VIDEOS_HEADER", "Walkthrough Video Library")}
      description={translateOr(
        t,
        "CORE_HELP_VIDEOS_SUBTEXT",
        "A guided walkthrough of the ticket workflow and portal features.",
      )}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {WALKTHROUGH_VIDEOS.map((video) => (
          <VideoTile key={video.id} video={video} />
        ))}
      </div>
    </FormSectionCard>
  );
}

const TILE_CLASS =
  "flex flex-col overflow-hidden rounded-lg border border-border bg-card text-left";

function VideoTile({ video }: { video: WalkthroughVideo }) {
  const { t } = useTranslate();
  const url = getConfigString(video.urlConfigKey);
  const thumbnail = getConfigString(video.thumbnailConfigKey);
  const isAvailable = Boolean(url);

  const content = (
    <>
      <span className="relative block aspect-video w-full">
        {thumbnail ? (
          <img src={thumbnail} alt="" className="size-full object-cover" />
        ) : (
          // Placeholder until globalConfigs sets this video's thumbnail
          <span
            aria-hidden="true"
            className="block size-full border-b border-dashed border-border bg-muted"
          />
        )}
        <span className="absolute inset-0 flex items-center justify-center">
          {/* Disabled look (Neutral_300 fill) until the video has a link. */}
          <span
            className={`flex size-10 items-center justify-center rounded-full border-2 border-primary-foreground text-primary-foreground ${
              isAvailable ? "bg-primary" : "bg-neutral-300"
            }`}
          >
            <PlayIcon className="size-4 fill-current" aria-hidden="true" />
          </span>
        </span>
      </span>
      <span className="flex flex-col gap-1 p-3">
        <span className="text-body-11 text-foreground">
          {translateOr(t, video.titleKey, video.title)}
        </span>
        <span className="text-body-12 text-muted-foreground">
          {translateOr(t, video.descriptionKey, video.description)}
        </span>
        {isAvailable ? (
          <span className="sr-only">
            {translateOr(t, "CORE_COMMON_OPENS_IN_NEW_TAB", "(opens in a new tab)")}
          </span>
        ) : (
          // Said in text too, so the disabled state isn't shown by color alone.
          <span className="text-body-13 text-muted-foreground">
            {translateOr(t, "CORE_HELP_VIDEO_COMING_SOON", "Video coming soon")}
          </span>
        )}
      </span>
    </>
  );

  if (!isAvailable) {
    return (
      <div aria-disabled="true" className={TILE_CLASS}>
        {content}
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`${TILE_CLASS} outline-none transition-shadow hover:shadow-active focus-visible:ring-[3px] focus-visible:ring-ring/50`}
    >
      {content}
    </a>
  );
}
