package org.egov.translation.service;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.egov.tracer.model.CustomException;
import org.egov.translation.config.TranslationConfiguration;
import org.egov.translation.util.BoundedCall;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The languages that can be translated to, read from the MDMS master common-masters.TranslationLanguages. A language
 * added there is used after at most translation.languages.cache.seconds, without a restart.
 */
@Component
@Slf4j
public class LanguageCatalog {

    static final String LANGUAGES_UNAVAILABLE = "TRANSLATION_LANGUAGES_UNAVAILABLE";
    private static final int PAGE_SIZE = 100;

    /** One record of the master. engine is null when the default engine is used. */
    public record Language(String code, String engineCode, String engine, boolean checkCarefully) {
    }

    private record Loaded(Map<String, Language> languages, Instant nextLoad) {
    }

    private final TranslationConfiguration config;
    private final Function<String, List<Language>> loader;
    private final Clock clock;
    private final Map<String, Loaded> byTenant = new ConcurrentHashMap<>();
    private final Set<String> reloading = ConcurrentHashMap.newKeySet();
    private final Map<String, Object> firstLoadLocks = new ConcurrentHashMap<>();

    @Autowired
    public LanguageCatalog(TranslationConfiguration config) {
        this(config, new MdmsLoader(config), Clock.systemUTC());
    }

    /** @param loader reads the active records of one state tenant, and throws when it can't */
    public LanguageCatalog(TranslationConfiguration config, Function<String, List<Language>> loader, Clock clock) {
        this.config = config;
        this.loader = loader;
        this.clock = clock;
    }

    /** The language of this locale, or empty when it can't be translated to. */
    public Optional<Language> find(String tenantId, String locale) {
        return Optional.ofNullable(languages(stateTenant(tenantId)).get(locale));
    }

    private Map<String, Language> languages(String tenant) {
        Loaded loaded = byTenant.get(tenant);
        if (loaded != null && clock.instant().isBefore(loaded.nextLoad())) {
            return loaded.languages();
        }
        if (loaded != null) {
            // an old list exists: one request reloads it, the others keep using the old list meanwhile
            if (!reloading.add(tenant)) {
                return loaded.languages();
            }
            try {
                return load(tenant, loaded);
            } finally {
                reloading.remove(tenant);
            }
        }
        // no list yet: the first request loads it, the others for this tenant wait for it (the load is time-bounded)
        synchronized (firstLoadLocks.computeIfAbsent(tenant, key -> new Object())) {
            loaded = byTenant.get(tenant);
            if (loaded != null) {
                return loaded.languages();
            }
            return load(tenant, null);
        }
    }

    private Map<String, Language> load(String tenant, Loaded previous) {
        Instant now = clock.instant();
        try {
            Map<String, Language> languages = loader.apply(tenant).stream()
                    .filter(language -> hasText(language.code()) && hasText(language.engineCode()))
                    .collect(Collectors.toMap(Language::code, language -> language, (first, second) -> first));
            byTenant.put(tenant, new Loaded(languages, now.plusSeconds(config.getLanguagesCacheSeconds())));
            log.info("Translation languages of {}: {}", tenant, languages.keySet());
            return languages;
        } catch (RuntimeException e) {
            if (previous == null) {
                log.error("Translation languages of {} could not be read from MDMS: {}", tenant, e.getMessage());
                throw new CustomException(LANGUAGES_UNAVAILABLE, "The list of languages could not be loaded");
            }
            // keep the last list, and try again a little later instead of on every request
            log.warn("Translation languages of {} could not be read from MDMS, the last list is kept: {}",
                    tenant, e.getMessage());
            byTenant.put(tenant, new Loaded(previous.languages(), now.plusSeconds(config.getLanguagesRetrySeconds())));
            return previous.languages();
        }
    }

    /** MDMS keeps the master at state level, e.g. livelihood for livelihood.bangalore. */
    private static String stateTenant(String tenantId) {
        int dot = tenantId.indexOf('.');
        return dot < 0 ? tenantId : tenantId.substring(0, dot);
    }

    private static boolean hasText(String text) {
        return text != null && !text.isBlank();
    }

    /** Reads the active records with the MDMS v2 search, page by page. */
    static final class MdmsLoader implements Function<String, List<Language>> {

        private final TranslationConfiguration config;
        private final RestTemplate restTemplate;

        MdmsLoader(TranslationConfiguration config) {
            this(config, createRestTemplate(config));
        }

        MdmsLoader(TranslationConfiguration config, RestTemplate restTemplate) {
            this.config = config;
            this.restTemplate = restTemplate;
        }

        private static RestTemplate createRestTemplate(TranslationConfiguration config) {
            HttpClient client = HttpClient.newBuilder()
                    .version(HttpClient.Version.HTTP_1_1)
                    .connectTimeout(Duration.ofMillis(config.getConnectTimeoutMs()))
                    .build();
            JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(client);
            factory.setReadTimeout(Duration.ofMillis(config.getReadTimeoutMs()));
            return new RestTemplate(factory);
        }

        @Override
        public List<Language> apply(String tenant) {
            List<Language> languages = new ArrayList<>();
            for (int offset = 0; ; offset += PAGE_SIZE) {
                Map<String, Object> body = Map.of(
                        "RequestInfo", Map.of("apiId", "translation-service"),
                        "MdmsCriteria", Map.of("tenantId", tenant, "schemaCode", config.getLanguagesSchema(),
                                "isActive", true, "limit", PAGE_SIZE, "offset", offset));
                // bounded as a whole: the read timeout alone does not stop a body that stalls after the headers
                JsonNode response = BoundedCall.call(() -> restTemplate.postForObject(
                        config.getMdmsHost() + config.getMdmsSearchEndpoint(), body, JsonNode.class),
                        Duration.ofMillis(config.getReadTimeoutMs()));
                JsonNode records = response == null ? null : response.get("mdms");
                if (records == null || !records.isArray()) {
                    throw new IllegalStateException("MDMS answered without mdms");
                }
                for (JsonNode record : records) {
                    if (record.path("isActive").asBoolean(true)) {
                        JsonNode data = record.path("data");
                        languages.add(new Language(text(data, "code"), text(data, "engineCode"),
                                text(data, "engine"), data.path("checkCarefully").asBoolean(false)));
                    }
                }
                if (records.size() < PAGE_SIZE) {
                    return languages;
                }
            }
        }

        private static String text(JsonNode data, String field) {
            JsonNode value = data.get(field);
            return value == null || value.isNull() ? null : value.asText().strip();
        }
    }
}
