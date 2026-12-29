package org.egov.translation.web.models;

public enum TranslationStatus {
    /** Translated, and every placeholder is present exactly once. */
    TRANSLATED,
    /** The engine lost or changed a placeholder. */
    PLACEHOLDER_MISMATCH,
    /** The engine failed or the time limit was reached. Can be tried again. */
    FAILED
}
