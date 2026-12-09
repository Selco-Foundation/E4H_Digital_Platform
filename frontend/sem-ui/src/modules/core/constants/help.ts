/**
 * MDMS masters behind the Help page, all under `common-masters` at the state-level tenant:
 *  - CRMTollFreeContact: the state-wise toll-free numbers micro-ui's login "Call toll-free" popup lists.
 *  - faqs: the master micro-ui's FAQs page reads. Its rows are keyed by module code, so the Help
 *    page reads the entry under HELP_MDMS_MODULE_KEY.
 */
export const HELP_MDMS_MODULE = "common-masters";
export const TOLL_FREE_MDMS_MASTER = "CRMTollFreeContact";
export const FAQS_MDMS_MASTER = "faqs";
/**
 * Optional globalConfigs fallback for the login page's toll-free popup, same row shape as
 * CRMTollFreeContact. Used only when MDMS returns nothing (as micro-ui does).
 */
export const TOLL_FREE_GLOBAL_CONFIG_KEY = "CRM_TOLL_FREE_CONTACTS";
export const HELP_MDMS_MODULE_KEY = "IM";

export interface WalkthroughVideo {
  id: string;
  titleKey: string;
  title: string;
  descriptionKey: string;
  description: string;
  /** globalConfigs key holding the video link; the tile isn't clickable until it is set. */
  urlConfigKey: string;
  /** globalConfigs key holding the thumbnail image; a placeholder shows until it is set. */
  thumbnailConfigKey: string;
}

/**
 * The walkthrough videos. There is no master for them yet, so the list lives here and each
 * video's link and thumbnail come from globalConfigs, like IM_RAISE_TICKET_BANNER_IMAGE.
 */
export const WALKTHROUGH_VIDEOS: WalkthroughVideo[] = [
  {
    id: "raise-ticket",
    titleKey: "CORE_HELP_VIDEO_RAISE_TICKET_TITLE",
    title: "Raising a Ticket",
    descriptionKey: "CORE_HELP_VIDEO_RAISE_TICKET_DESC",
    description: "Step-by-step guide to creating a new service request.",
    urlConfigKey: "HELP_VIDEO_RAISE_TICKET_URL",
    thumbnailConfigKey: "HELP_VIDEO_RAISE_TICKET_THUMBNAIL",
  },
  {
    id: "track-progress",
    titleKey: "CORE_HELP_VIDEO_TRACK_PROGRESS_TITLE",
    title: "Tracking Progress",
    descriptionKey: "CORE_HELP_VIDEO_TRACK_PROGRESS_DESC",
    description: "How to monitor the status of your active tickets.",
    urlConfigKey: "HELP_VIDEO_TRACK_PROGRESS_URL",
    thumbnailConfigKey: "HELP_VIDEO_TRACK_PROGRESS_THUMBNAIL",
  },
  {
    id: "supporting-media",
    titleKey: "CORE_HELP_VIDEO_SUPPORTING_MEDIA_TITLE",
    title: "Adding Supporting Media",
    descriptionKey: "CORE_HELP_VIDEO_SUPPORTING_MEDIA_DESC",
    description: "Uploading photos and documents to your ticket.",
    urlConfigKey: "HELP_VIDEO_SUPPORTING_MEDIA_URL",
    thumbnailConfigKey: "HELP_VIDEO_SUPPORTING_MEDIA_THUMBNAIL",
  },
];
