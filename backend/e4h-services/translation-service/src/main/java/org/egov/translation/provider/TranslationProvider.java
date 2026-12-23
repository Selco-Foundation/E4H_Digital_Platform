package org.egov.translation.provider;

import java.time.Instant;
import java.util.List;

/** One translation engine. To add an engine, add one class that implements this, and its settings. */
public interface TranslationProvider {

    /** Name used in translation.provider.default and in the engine field of the MDMS language record. */
    String name();

    /** True when the credentials are present. */
    boolean isConfigured();

    /**
     * Translates from English. The result has the same size and order as the input.
     *
     * @param deadline no new call to the engine starts after this time
     * @throws TranslationProviderException when the engine gives no usable answer
     */
    List<String> translate(List<String> lines, String targetLanguage, Instant deadline);
}
