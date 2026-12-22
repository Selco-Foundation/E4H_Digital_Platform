package org.egov.translation.provider;

import com.sun.net.httpserver.HttpServer;
import org.egov.translation.config.TranslationConfiguration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.ExpectedCount;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

@ExtendWith(OutputCaptureExtension.class)
class BhashiniProviderTest {

    private static final String URL = "http://bhashini.test/pipeline";
    private static final String KEY = "secret-test-key";
    private static final Instant NOW = Instant.parse("2026-12-10T10:00:00Z");
    private static final Instant LATER = NOW.plusSeconds(35);

    private MockRestServiceServer server;
    private BhashiniProvider provider;

    @BeforeEach
    void setUp() {
        RestTemplate restTemplate = new RestTemplate();
        server = MockRestServiceServer.bindTo(restTemplate).build();
        provider = new BhashiniProvider(config(URL, KEY), restTemplate, Clock.fixed(NOW, ZoneOffset.UTC));
    }

    private static TranslationConfiguration config(String url, String key) {
        return TranslationConfiguration.builder()
                .bhashiniUrl(url).bhashiniKey(key).connectTimeoutMs(500).readTimeoutMs(300).build();
    }

    private static String reply(String... targets) {
        StringBuilder output = new StringBuilder();
        for (String target : targets) {
            output.append(output.isEmpty() ? "" : ",")
                    .append("{\"source\":\"x\",\"target\":\"").append(target).append("\"}");
        }
        return "{\"pipelineResponse\":[{\"taskType\":\"translation\",\"config\":null,\"audio\":null,\"output\":["
                + output + "]}]}";
    }

    @Test
    void sendsTheLinesAndReturnsTheTargetsInOrder() {
        server.expect(requestTo(URL))
                .andExpect(header("Authorization", KEY))
                .andExpect(content().json("""
                        {"pipelineTasks":[{"taskType":"translation",
                          "config":{"language":{"sourceLanguage":"en","targetLanguage":"kn"}}}],
                         "inputData":{"input":[{"source":"Comments"},{"source":"Home"}]}}""", true))
                .andRespond(withSuccess(reply("ಕಾಮೆಂಟ್ಗಳು", "ಮನೆ"), MediaType.APPLICATION_JSON));

        assertEquals(List.of("ಕಾಮೆಂಟ್ಗಳು", "ಮನೆ"), provider.translate(List.of("Comments", "Home"), "kn", LATER));
        server.verify();
    }

    @Test
    void wrongKeyIsNotRetriedAndNothingSecretIsLogged(CapturedOutput output) {
        server.expect(ExpectedCount.once(), requestTo(URL)).andRespond(withStatus(HttpStatus.UNAUTHORIZED)
                .contentType(MediaType.APPLICATION_JSON).body("{\"detail\":{\"message\":\"Not authenticated\"}}"));

        TranslationProviderException e = assertThrows(TranslationProviderException.class,
                () -> provider.translate(List.of("Private text"), "kn", LATER));

        server.verify();
        assertEquals("Bhashini: HTTP 401", e.getMessage());
        assertFalse(output.getAll().contains(KEY));
        assertFalse(output.getAll().contains("Private text"));
        assertFalse(output.getAll().contains("Not authenticated"));
    }

    @Test
    void serverErrorIsRetriedOnce() {
        server.expect(requestTo(URL)).andRespond(withStatus(HttpStatus.INTERNAL_SERVER_ERROR));
        server.expect(requestTo(URL)).andRespond(withSuccess(reply("घर"), MediaType.APPLICATION_JSON));

        assertEquals(List.of("घर"), provider.translate(List.of("Home"), "hi", LATER));
        server.verify();
    }

    @Test
    void secondServerErrorGivesUp() {
        server.expect(ExpectedCount.twice(), requestTo(URL)).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThrows(TranslationProviderException.class, () -> provider.translate(List.of("Home"), "hi", LATER));
        server.verify();
    }

    @Test
    void noCallStartsAfterTheDeadline() {
        server.expect(ExpectedCount.never(), requestTo(URL));

        assertThrows(TranslationProviderException.class,
                () -> provider.translate(List.of("Home"), "hi", NOW.minusMillis(1)));
        server.verify();
    }

    @Test
    void tooFewLinesOrAnEmptyReplyIsRefused() {
        server.expect(requestTo(URL)).andRespond(withSuccess(reply("घर"), MediaType.APPLICATION_JSON));
        server.expect(requestTo(URL)).andRespond(withSuccess("{}", MediaType.APPLICATION_JSON));

        assertThrows(TranslationProviderException.class, () -> provider.translate(List.of("A", "B"), "hi", LATER));
        assertThrows(TranslationProviderException.class, () -> provider.translate(List.of("A", "B"), "hi", LATER));
    }

    @Test
    void unreadableReplyIsNotRetried() {
        server.expect(ExpectedCount.once(), requestTo(URL)).andRespond(withSuccess("<html>", MediaType.TEXT_HTML));

        assertThrows(TranslationProviderException.class, () -> provider.translate(List.of("A"), "hi", LATER));
        server.verify();
    }

    @Test
    void colonWrittenAsVisargaIsCorrected() {
        server.expect(requestTo(URL)).andRespond(withSuccess(
                reply("तारीखः 9001", "ದಿನಾಂಕಃ", "દૂર કરી શકાતી નથીઃ 9001", "दुःख", "प्रायः", "स्थिति: ठीक"),
                MediaType.APPLICATION_JSON));

        assertEquals(List.of("तारीख: 9001", "ದಿನಾಂಕ:", "દૂર કરી શકાતી નથી: 9001", "दुःख", "प्रायः", "स्थिति: ठीक"),
                provider.translate(List.of("Date: 9001", "Date:", "Cannot be removed: 9001", "Sorrow:", "Often", "Status: ok"),
                        "hi", LATER));
    }

    @Test
    void isConfiguredOnlyWithAKey() {
        assertTrue(provider.isConfigured());
        assertFalse(new BhashiniProvider(config(URL, "")).isConfigured());
        assertFalse(new BhashiniProvider(config(URL, null)).isConfigured());
    }

    @Test
    void onlyAsManyVisargasAsColonsAreChanged() {
        assertEquals("नोट: प्रायः ठीक", BhashiniProvider.restoreColon("Note: usually fine", "नोटः प्रायः ठीक"));
        assertEquals("प्रायः ठीक", BhashiniProvider.restoreColon("Usually fine", "प्रायः ठीक"));
    }

    /** A server that sends the headers and then stalls the body is given up after the time limit. */
    @Test
    void stalledBodyIsGivenUp() throws IOException {
        HttpServer http = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        http.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
        http.createContext("/stall", exchange -> {
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(200, 1000);
            exchange.getResponseBody().write("{\"pipelineResponse\":".getBytes());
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
            String url = "http://localhost:" + http.getAddress().getPort() + "/stall";
            TranslationConfiguration slow = TranslationConfiguration.builder()
                    .bhashiniUrl(url).bhashiniKey(KEY).connectTimeoutMs(500).readTimeoutMs(1200).build();
            long start = System.nanoTime();
            assertThrows(TranslationProviderException.class, () ->
                    new BhashiniProvider(slow).translate(List.of("A"), "hi", Instant.now().plusSeconds(30)));
            long seconds = (System.nanoTime() - start) / 1_000_000_000L;
            assertTrue(seconds < 6, "gave up after " + seconds + " s");
        } finally {
            http.stop(0);
        }
    }

    /** With the real HTTP client: a slow server is given up after the read timeout, twice, and 401 is not retried. */
    @Test
    void realClientHonoursTheTimeoutAndReads401() throws IOException {
        AtomicInteger slowCalls = new AtomicInteger();
        AtomicInteger refusedCalls = new AtomicInteger();
        HttpServer http = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        http.setExecutor(java.util.concurrent.Executors.newCachedThreadPool());
        http.createContext("/slow", exchange -> {
            slowCalls.incrementAndGet();
            try {
                Thread.sleep(1500);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            exchange.close();
        });
        http.createContext("/refused", exchange -> {
            refusedCalls.incrementAndGet();
            exchange.sendResponseHeaders(401, -1);
            exchange.close();
        });
        http.start();
        try {
            String base = "http://localhost:" + http.getAddress().getPort();
            Instant deadline = Instant.now().plusSeconds(30);

            assertThrows(TranslationProviderException.class, () ->
                    new BhashiniProvider(config(base + "/slow", KEY)).translate(List.of("A"), "hi", deadline));
            assertEquals(2, slowCalls.get());

            TranslationProviderException e = assertThrows(TranslationProviderException.class, () ->
                    new BhashiniProvider(config(base + "/refused", KEY)).translate(List.of("A"), "hi", deadline));
            assertEquals("Bhashini: HTTP 401", e.getMessage());
            assertEquals(1, refusedCalls.get());
        } finally {
            http.stop(0);
        }
    }
}
