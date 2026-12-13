package org.egov.translation.provider;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.extern.slf4j.Slf4j;
import org.egov.translation.config.TranslationConfiguration;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@Component
@Slf4j
public class BhashiniProvider implements TranslationProvider {

    private static final int MAX_ATTEMPTS = 2;
    /** Visarga of Devanagari, Bengali/Assamese, Gujarati, Odia and Kannada at the end of a word. */
    private static final Pattern FINAL_VISARGA = Pattern.compile("[\\u0903\\u0983\\u0A83\\u0B03\\u0C83](?=\\s|$)");

    private final TranslationConfiguration config;
    private final RestTemplate restTemplate;
    private final Clock clock;

    @Autowired
    public BhashiniProvider(TranslationConfiguration config) {
        this(config, createRestTemplate(config), Clock.systemUTC());
    }

    BhashiniProvider(TranslationConfiguration config, RestTemplate restTemplate, Clock clock) {
        this.config = config;
        this.restTemplate = restTemplate;
        this.clock = clock;
    }

    /** Not a Spring bean, so these time limits can't be confused with tracer's RestTemplate. */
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
    public String name() {
        return "BHASHINI";
    }

    @Override
    public boolean isConfigured() {
        return config.getBhashiniKey() != null && !config.getBhashiniKey().isBlank();
    }

    @Override
    public List<String> translate(List<String> lines, String targetLanguage, Instant deadline) {
        List<String> targets = readTargets(call(lines, targetLanguage, deadline));
        if (targets.size() != lines.size()) {
            throw new TranslationProviderException(
                    "Bhashini returned " + targets.size() + " lines for " + lines.size());
        }
        List<String> corrected = new ArrayList<>(targets.size());
        for (int i = 0; i < targets.size(); i++) {
            corrected.add(restoreColon(lines.get(i), targets.get(i)));
        }
        return corrected;
    }

    private JsonNode call(List<String> lines, String targetLanguage, Instant deadline) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set(HttpHeaders.AUTHORIZATION, config.getBhashiniKey());
        HttpEntity<Map<String, Object>> request = new HttpEntity<>(requestBody(lines, targetLanguage), headers);

        String problem = "time limit reached";
        for (int attempt = 1; attempt <= MAX_ATTEMPTS && !clock.instant().isAfter(deadline); attempt++) {
            try {
                return restTemplate.postForObject(config.getBhashiniUrl(), request, JsonNode.class);
            } catch (HttpStatusCodeException e) {
                int status = e.getStatusCode().value();
                problem = "HTTP " + status;
                if (status != 429 && status < 500) {
                    break;
                }
            } catch (ResourceAccessException e) {
                problem = "no answer in time or no connection";
            } catch (RestClientException e) {
                problem = "unreadable reply";
                break;
            }
            log.warn("Bhashini call failed: language={} attempt={} problem={}", targetLanguage, attempt, problem);
        }
        throw new TranslationProviderException("Bhashini: " + problem);
    }

    private static Map<String, Object> requestBody(List<String> lines, String targetLanguage) {
        return Map.of(
                "pipelineTasks", List.of(Map.of(
                        "taskType", "translation",
                        "config", Map.of("language", Map.of(
                                "sourceLanguage", "en",
                                "targetLanguage", targetLanguage)))),
                "inputData", Map.of(
                        "input", lines.stream().map(line -> Map.of("source", line)).toList()));
    }

    private static List<String> readTargets(JsonNode reply) {
        List<String> targets = new ArrayList<>();
        if (reply != null) {
            for (JsonNode output : reply.path("pipelineResponse").path(0).path("output")) {
                targets.add(output.path("target").asText(""));
            }
        }
        return targets;
    }

    /** Bhashini writes a colon at the end of a word as a visarga: "Date:" becomes "तारीखः". */
    private static String restoreColon(String english, String translated) {
        if (english.contains(":") && !translated.contains(":")) {
            return FINAL_VISARGA.matcher(translated).replaceAll(":");
        }
        return translated;
    }
}
