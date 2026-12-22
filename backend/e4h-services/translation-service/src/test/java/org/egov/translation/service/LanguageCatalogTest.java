package org.egov.translation.service;

import org.egov.tracer.model.CustomException;
import org.egov.translation.config.TranslationConfiguration;
import org.egov.translation.service.LanguageCatalog.Language;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;
import static org.springframework.http.HttpMethod.POST;

class LanguageCatalogTest {

    private final TranslationConfiguration config = TranslationConfiguration.builder()
            .mdmsHost("http://mdms").mdmsSearchEndpoint("/egov-mdms-service/v2/_search")
            .languagesSchema("common-masters.TranslationLanguages")
            .languagesCacheSeconds(300).languagesRetrySeconds(30)
            .build();

    /** A clock the test moves forward. */
    private static final class TestClock extends Clock {
        private Instant now = Instant.parse("2026-12-17T10:00:00Z");

        void advanceSeconds(long seconds) {
            now = now.plusSeconds(seconds);
        }

        @Override
        public Instant instant() {
            return now;
        }

        @Override
        public ZoneOffset getZone() {
            return ZoneOffset.UTC;
        }

        @Override
        public Clock withZone(java.time.ZoneId zone) {
            return this;
        }
    }

    /** Answers with the current list, or fails when it is null. Counts calls and remembers the tenants. */
    private static final class FakeMdms implements Function<String, List<Language>> {
        private List<Language> languages = List.of(new Language("ka_IN", "kn", null, false));
        private final List<String> tenants = new ArrayList<>();

        @Override
        public List<Language> apply(String tenant) {
            tenants.add(tenant);
            if (languages == null) {
                throw new IllegalStateException("MDMS is down");
            }
            return languages;
        }
    }

    private final TestClock clock = new TestClock();
    private final FakeMdms mdms = new FakeMdms();
    private final LanguageCatalog catalog = new LanguageCatalog(config, mdms, clock);

    @Test
    void findsALanguageOfTheList() {
        assertEquals(Optional.of(new Language("ka_IN", "kn", null, false)), catalog.find("livelihood", "ka_IN"));
        assertEquals(Optional.empty(), catalog.find("livelihood", "hi_IN"));
    }

    @Test
    void readsTheMasterOfTheStateTenant() {
        catalog.find("livelihood.bangalore", "ka_IN");
        assertEquals(List.of("livelihood"), mdms.tenants);
    }

    @Test
    void usesTheListUntilTheCacheTimeIsOver() {
        catalog.find("livelihood", "ka_IN");
        mdms.languages = List.of(new Language("hi_IN", "hi", null, false));
        clock.advanceSeconds(299);
        assertTrue(catalog.find("livelihood", "hi_IN").isEmpty());
        assertEquals(1, mdms.tenants.size());

        clock.advanceSeconds(1);
        assertTrue(catalog.find("livelihood", "hi_IN").isPresent());
        assertTrue(catalog.find("livelihood", "ka_IN").isEmpty());
        assertEquals(2, mdms.tenants.size());
    }

    @Test
    void keepsTheLastListWhenMdmsFailsAndTriesAgainLater() {
        catalog.find("livelihood", "ka_IN");
        mdms.languages = null;
        clock.advanceSeconds(300);
        assertTrue(catalog.find("livelihood", "ka_IN").isPresent());
        assertEquals(2, mdms.tenants.size());

        clock.advanceSeconds(29);
        assertTrue(catalog.find("livelihood", "ka_IN").isPresent());
        assertEquals(2, mdms.tenants.size(), "no new call before the retry time");

        mdms.languages = List.of(new Language("hi_IN", "hi", null, false));
        clock.advanceSeconds(1);
        assertTrue(catalog.find("livelihood", "hi_IN").isPresent());
    }

    @Test
    void reportsWhenThereIsNoListAtAll() {
        mdms.languages = null;
        CustomException error = assertThrows(CustomException.class, () -> catalog.find("livelihood", "ka_IN"));
        assertEquals("TRANSLATION_LANGUAGES_UNAVAILABLE", error.getCode());
    }

    @Test
    void skipsRecordsWithoutCodeOrEngineCode() {
        mdms.languages = List.of(new Language("hi_IN", " ", null, false), new Language(null, "kn", null, false),
                new Language("mr_IN", "mr", null, false));
        assertTrue(catalog.find("livelihood", "hi_IN").isEmpty());
        assertTrue(catalog.find("livelihood", "mr_IN").isPresent());
    }

    @Test
    void mdmsLoaderReadsActiveRecordsPageByPage() {
        RestTemplate restTemplate = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(restTemplate).build();
        String firstPage = IntStream.range(0, 100)
                .mapToObj(i -> "{\"isActive\": true, \"data\": {\"code\": \"l%d_IN\", \"engineCode\": \"l%d\"}}".formatted(i, i))
                .collect(Collectors.joining(",", "{\"mdms\": [", "]}"));
        server.expect(requestTo("http://mdms/egov-mdms-service/v2/_search")).andExpect(method(POST))
                .andExpect(jsonPath("$.MdmsCriteria.tenantId").value("livelihood"))
                .andExpect(jsonPath("$.MdmsCriteria.schemaCode").value("common-masters.TranslationLanguages"))
                .andExpect(jsonPath("$.MdmsCriteria.isActive").value(true))
                .andExpect(jsonPath("$.MdmsCriteria.offset").value(0))
                .andRespond(withSuccess(firstPage, MediaType.APPLICATION_JSON));
        server.expect(requestTo("http://mdms/egov-mdms-service/v2/_search"))
                .andExpect(jsonPath("$.MdmsCriteria.offset").value(100))
                .andRespond(withSuccess("""
                        {"mdms": [
                          {"isActive": true, "data": {"code": "kha_IN", "engineCode": "kha", "checkCarefully": true}},
                          {"isActive": true, "data": {"code": "ka_IN", "engineCode": "kn", "engine": "GOOGLE"}},
                          {"isActive": false, "data": {"code": "mr_IN", "engineCode": "mr"}}
                        ]}""", MediaType.APPLICATION_JSON));

        List<Language> languages = new LanguageCatalog.MdmsLoader(config, restTemplate).apply("livelihood");

        server.verify();
        assertEquals(102, languages.size());
        assertTrue(languages.contains(new Language("kha_IN", "kha", null, true)));
        assertTrue(languages.contains(new Language("ka_IN", "kn", "GOOGLE", false)));
        assertTrue(languages.stream().noneMatch(language -> language.code().equals("mr_IN")));
    }

    @Test
    void mdmsLoaderFailsOnAnError() {
        RestTemplate restTemplate = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(restTemplate).build();
        server.expect(requestTo("http://mdms/egov-mdms-service/v2/_search")).andRespond(withServerError());
        LanguageCatalog.MdmsLoader loader = new LanguageCatalog.MdmsLoader(config, restTemplate);
        assertThrows(RuntimeException.class, () -> loader.apply("livelihood"));
    }

    @Test
    void mdmsLoaderFailsOnAnAnswerWithoutRecords() {
        RestTemplate restTemplate = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(restTemplate).build();
        server.expect(requestTo("http://mdms/egov-mdms-service/v2/_search"))
                .andRespond(withSuccess("{\"Errors\": []}", MediaType.APPLICATION_JSON));
        LanguageCatalog.MdmsLoader loader = new LanguageCatalog.MdmsLoader(config, restTemplate);
        assertThrows(IllegalStateException.class, () -> loader.apply("livelihood"));
    }

    /** While one request reloads an expired list, the others answer from the old list instead of waiting. */
    @Test
    void othersUseTheOldListWhileOneRequestReloads() throws Exception {
        java.util.concurrent.CountDownLatch reloadStarted = new java.util.concurrent.CountDownLatch(1);
        java.util.concurrent.CountDownLatch finishReload = new java.util.concurrent.CountDownLatch(1);
        java.util.concurrent.atomic.AtomicInteger calls = new java.util.concurrent.atomic.AtomicInteger();
        LanguageCatalog slowCatalog = new LanguageCatalog(config, tenant -> {
            if (calls.incrementAndGet() > 1) {
                reloadStarted.countDown();
                try {
                    finishReload.await();
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                }
                return List.of(new Language("hi_IN", "hi", null, false));
            }
            return List.of(new Language("ka_IN", "kn", null, false));
        }, clock);
        slowCatalog.find("livelihood", "ka_IN");
        clock.advanceSeconds(300);

        Thread reloader = new Thread(() -> slowCatalog.find("livelihood", "hi_IN"));
        reloader.start();
        assertTrue(reloadStarted.await(5, java.util.concurrent.TimeUnit.SECONDS));
        assertTrue(slowCatalog.find("livelihood", "ka_IN").isPresent(), "old list while the reload runs");
        assertEquals(2, calls.get(), "no second reload at the same time");

        finishReload.countDown();
        reloader.join(5000);
        assertTrue(slowCatalog.find("livelihood", "hi_IN").isPresent());
    }

    /** MDMS that sends the headers and then stalls the body is given up after the read timeout. */
    @Test
    void stalledMdmsBodyIsGivenUp() throws Exception {
        com.sun.net.httpserver.HttpServer http = com.sun.net.httpserver.HttpServer.create(
                new java.net.InetSocketAddress(java.net.InetAddress.getLoopbackAddress(), 0), 0);
        http.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
        http.createContext("/egov-mdms-service/v2/_search", exchange -> {
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, 1000);
            exchange.getResponseBody().write("{\"mdms\":[".getBytes());
            exchange.getResponseBody().flush();
            try {
                Thread.sleep(10_000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            exchange.close();
        });
        http.start();
        try {
            TranslationConfiguration slow = TranslationConfiguration.builder()
                    .mdmsHost("http://localhost:" + http.getAddress().getPort())
                    .mdmsSearchEndpoint("/egov-mdms-service/v2/_search")
                    .languagesSchema("common-masters.TranslationLanguages")
                    .connectTimeoutMs(500).readTimeoutMs(1000).build();
            long start = System.nanoTime();
            assertThrows(RuntimeException.class, () -> new LanguageCatalog.MdmsLoader(slow).apply("livelihood"));
            long seconds = (System.nanoTime() - start) / 1_000_000_000L;
            assertTrue(seconds < 5, "gave up after " + seconds + " s");
        } finally {
            http.stop(0);
        }
    }
}
