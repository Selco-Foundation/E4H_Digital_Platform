/** Pause after typing before a search runs, as in installation-ui. */
export const FA_SEARCH_DEBOUNCE_MS = 500;

/** vendor-registry rejects a page larger than this. */
export const VENDOR_SEARCH_PAGE_SIZE = 100;

/** Assets, and an AMC's assets and visits, are shown without paging. */
export const ASSET_LIMIT = 1000;
export const AMC_CHILD_LIMIT = 100;

export const BULK_UPLOAD_FILE_TYPES = [".xls", ".xlsx"];

/** How long facility masters and vendor organisations are reused before they are read again. */
export const MASTER_STALE_MS = 5 * 60_000;
