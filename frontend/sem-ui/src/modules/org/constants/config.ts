/** Page size the organisation and user tables open with. */
export const ORG_DEFAULT_PAGE_SIZE = 10;

/** Pause after typing before a search runs, as in installation-ui. */
export const ORG_SEARCH_DEBOUNCE_MS = 350;

/**
 * Wait after a save before the lists are read again. A save is written to the database a moment after
 * the API answers, so reading at once can bring back the old values.
 */
export const ORG_SAVE_REFRESH_DELAY_MS = 1000;

/** The longest wait after saving a user, which grows with the number of places they work in. */
export const ORG_USER_SAVE_REFRESH_MAX_DELAY_MS = 5000;

/** How long the "login email failed" message stays up: it leaves the admin something to do. */
export const EMAIL_FAILED_TOAST_MS = 10_000;

/** The boundary hierarchy jurisdictions belong to. */
export const BOUNDARY_HIERARCHY = "SELCO";

/** The sub type every new vendor organisation gets, as in installation-ui. */
export const DEFAULT_VENDOR_SUB_TYPE = "INSTALLATION_VENDOR";
