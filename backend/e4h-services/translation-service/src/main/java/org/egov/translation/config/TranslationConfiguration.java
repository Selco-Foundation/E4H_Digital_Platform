package org.egov.translation.config;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Component
public class TranslationConfiguration {

    @Value("${translation.provider.default}")
    private String defaultProvider;

    /** MDMS v2, where the languages that can be translated to are kept. */
    @Value("${egov.mdms.host}")
    private String mdmsHost;

    @Value("${egov.mdms.v2.search.endpoint}")
    private String mdmsSearchEndpoint;

    /** The MDMS master with one record per language, see LanguageCatalog. */
    @Value("${translation.languages.schema}")
    private String languagesSchema;

    /** How long the language list is used before it is read again. */
    @Value("${translation.languages.cache.seconds}")
    private long languagesCacheSeconds;

    /** When MDMS can't be read, the last list is kept and MDMS is tried again after this. */
    @Value("${translation.languages.retry.seconds}")
    private long languagesRetrySeconds;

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
}
