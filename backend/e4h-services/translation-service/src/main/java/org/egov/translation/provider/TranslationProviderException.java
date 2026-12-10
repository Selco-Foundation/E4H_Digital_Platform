package org.egov.translation.provider;

/** The message goes to the log, so it must never contain keys, message texts or the engine's reply. */
public class TranslationProviderException extends RuntimeException {

    public TranslationProviderException(String message) {
        super(message);
    }
}
