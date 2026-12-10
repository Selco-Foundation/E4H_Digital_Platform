package org.egov.translation.config;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.Map;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Component
public class TranslationConfiguration {

    @Value("${translation.provider.default}")
    private String defaultProvider;

    /** Locale to engine name, for languages that should not use the default engine. */
    @Value("#{T(org.egov.translation.config.TranslationConfiguration).parsePairs('${translation.provider.overrides:}')}")
    private Map<String, String> providerOverrides;

    /** Locale to the language code the engines use, e.g. ka_IN to kn. */
    @Value("#{T(org.egov.translation.config.TranslationConfiguration).parsePairs('${translation.locales}')}")
    private Map<String, String> locales;

    @Value("${translation.max.messages}")
    private int maxMessages;

    @Value("${translation.max.message.length}")
    private int maxMessageLength;

    @Value("${translation.batch.size}")
    private int batchSize;

    @Value("${translation.connect.timeout.ms}")
    private int connectTimeoutMs;

    @Value("${translation.read.timeout.ms}")
    private int readTimeoutMs;

    @Value("${translation.deadline.ms}")
    private long deadlineMs;

    @Value("${translation.bhashini.url}")
    private String bhashiniUrl;

    @Value("${translation.bhashini.key}")
    private String bhashiniKey;

    /** Reads "a:b,c:d". A malformed value stops the start-up, so a typing error is noticed at once. */
    public static Map<String, String> parsePairs(String text) {
        Map<String, String> pairs = new LinkedHashMap<>();
        if (text == null || text.isBlank()) {
            return pairs;
        }
        for (String pair : text.split(",")) {
            String[] parts = pair.trim().split(":");
            if (parts.length != 2 || parts[0].isBlank() || parts[1].isBlank()) {
                throw new IllegalArgumentException("Expected pairs like hi_IN:hi,ka_IN:kn but found '" + pair + "'");
            }
            pairs.put(parts[0].trim(), parts[1].trim());
        }
        return pairs;
    }
}
