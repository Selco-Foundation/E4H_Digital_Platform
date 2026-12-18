package org.egov.translation.service;

import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.egov.translation.config.TranslationConfiguration;
import org.egov.translation.provider.TranslationProvider;
import org.egov.translation.provider.TranslationProviderException;
import org.egov.translation.web.models.Message;
import org.egov.translation.web.models.Translation;
import org.egov.translation.web.models.TranslationRequest;
import org.egov.translation.web.models.TranslationResponse;
import org.egov.translation.web.models.TranslationStatus;
import org.junit.jupiter.api.Test;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.function.UnaryOperator;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TranslationServiceTest {

    /** Puts "T:" before every line, unless the test changes the answer. Remembers what it was asked. */
    private static class FakeProvider implements TranslationProvider {
        private final String name;
        private final boolean configured;
        private final List<List<String>> calls = new ArrayList<>();
        private String language;
        private Instant deadline;
        private UnaryOperator<List<String>> answer = lines -> lines.stream().map(line -> "T:" + line).toList();

        FakeProvider(String name, boolean configured) {
            this.name = name;
            this.configured = configured;
        }

        @Override
        public String name() {
            return name;
        }

        @Override
        public boolean isConfigured() {
            return configured;
        }

        @Override
        public List<String> translate(List<String> lines, String targetLanguage, Instant deadline) {
            calls.add(lines);
            language = targetLanguage;
            this.deadline = deadline;
            return answer.apply(lines);
        }
    }

    private final FakeProvider main = new FakeProvider("MAIN", true);
    private final FakeProvider other = new FakeProvider("OTHER", true);
    private final FakeProvider withoutKey = new FakeProvider("NOKEY", false);

    private TranslationService service(String defaultProvider) {
        TranslationConfiguration config = TranslationConfiguration.builder()
                .defaultProvider(defaultProvider)
                .languagesCacheSeconds(300).languagesRetrySeconds(30)
                .maxMessages(25).maxMessageLength(2000).batchSize(2).deadlineMs(35000)
                .build();
        LanguageCatalog catalog = new LanguageCatalog(config, tenant -> List.of(
                new LanguageCatalog.Language("hi_IN", "hi", null, false),
                new LanguageCatalog.Language("ka_IN", "kn", "", false),
                new LanguageCatalog.Language("mr_IN", "mr", "OTHER", false)), Clock.systemUTC());
        return new TranslationService(config, new TranslationRequestValidator(config, catalog),
                List.of(main, other, withoutKey));
    }

    private static TranslationRequest request(String locale, String... texts) {
        List<Message> messages = new ArrayList<>();
        for (String text : texts) {
            messages.add(new Message("CODE_" + messages.size(), "rainmaker-im", text));
        }
        return new TranslationRequest(new RequestInfo(), "livelihood", locale, messages);
    }

    private List<Translation> translate(String... texts) {
        return service("MAIN").translate(request("ka_IN", texts)).getTranslations();
    }

    @Test
    void translatesInTheOrderOfTheRequest() {
        TranslationResponse response = service("MAIN").translate(request("ka_IN", "One", "Two {a}", "Three"));

        assertEquals("MAIN", response.getProvider());
        assertEquals("successful", response.getResponseInfo().getStatus());
        assertEquals("kn", main.language);
        assertEquals(List.of(List.of("One", "Two 9001"), List.of("Three")), main.calls);
        assertEquals(new Translation("CODE_1", "rainmaker-im", "ka_IN", "T:Two {a}", TranslationStatus.TRANSLATED),
                response.getTranslations().get(1));
        assertEquals("T:Three", response.getTranslations().get(2).getMessage());
    }

    @Test
    void keepsLineBreaksAndDoesNotSendLinesWithoutWords() {
        List<Translation> result = translate("Dear {name},\r\n\n  Link:  \n{url}\nThanks");

        assertEquals("T:Dear {name},\n\n  T:Link:  \n{url}\nT:Thanks", result.get(0).getMessage());
        assertEquals(List.of(List.of("Dear 9001,", "Link:"), List.of("Thanks")), main.calls);
    }

    @Test
    void messageWithoutWordsIsReturnedWithoutCallingTheEngine() {
        assertEquals("{count} / {total}", translate("{count} / {total}").get(0).getMessage());
        assertTrue(main.calls.isEmpty());
    }

    @Test
    void failedBatchFailsOnlyItsOwnMessages() {
        main.answer = lines -> {
            if (lines.contains("Three")) {
                throw new TranslationProviderException("HTTP 500");
            }
            return lines;
        };
        List<Translation> result = translate("One", "Two", "Three\nFour", "Five");

        assertEquals(List.of(TranslationStatus.TRANSLATED, TranslationStatus.TRANSLATED, TranslationStatus.FAILED,
                TranslationStatus.TRANSLATED), result.stream().map(Translation::getStatus).toList());
        assertNull(result.get(2).getMessage());
    }

    @Test
    void oneFailedLineFailsTheWholeMessage() {
        main.answer = lines -> {
            if (lines.contains("Three")) {
                throw new TranslationProviderException("HTTP 500");
            }
            return lines;
        };

        assertEquals(TranslationStatus.FAILED, translate("One\nTwo\nThree").get(0).getStatus());
    }

    @Test
    void wrongNumberOfLinesFailsTheWholeBatch() {
        main.answer = lines -> lines.subList(0, 1);

        assertTrue(translate("One", "Two").stream().allMatch(t -> t.getStatus() == TranslationStatus.FAILED));
    }

    @Test
    void blankAnswerIsAFailure() {
        main.answer = lines -> lines.stream().map(line -> " ").toList();

        assertEquals(TranslationStatus.FAILED, translate("One").get(0).getStatus());
    }

    @Test
    void lostPlaceholderIsNeverReturnedAsTranslated() {
        main.answer = lines -> lines.stream().map(line -> line.replace("9001", "")).toList();
        List<Translation> result = translate("Hello {name}", "Hello");

        assertEquals(TranslationStatus.PLACEHOLDER_MISMATCH, result.get(0).getStatus());
        assertNull(result.get(0).getMessage());
        assertEquals(TranslationStatus.TRANSLATED, result.get(1).getStatus());
    }

    @Test
    void placeholderThatMovesToAnotherLineIsAMismatch() {
        main.answer = lines -> List.of("second 9002", "first 9001");

        assertEquals(TranslationStatus.PLACEHOLDER_MISMATCH,
                translate("First {a}\nSecond {b}").get(0).getStatus());
    }

    @Test
    void deadlineIsPassedToTheEngine() {
        Instant before = Instant.now();
        translate("One");

        assertTrue(Duration.between(before, main.deadline).compareTo(Duration.ofSeconds(35)) >= 0);
        assertTrue(Duration.between(before, main.deadline).compareTo(Duration.ofSeconds(40)) < 0);
    }

    @Test
    void engineOfTheLanguageComesBeforeTheDefault() {
        assertEquals("OTHER", service("MAIN").translate(request("mr_IN", "One")).getProvider());
        assertTrue(main.calls.isEmpty());
    }

    @Test
    void unknownEngineOrMissingKeyIsReported() {
        for (String provider : List.of("GOOGLE", "NOKEY")) {
            assertError("TRANSLATION_PROVIDER_NOT_CONFIGURED", service(provider), request("ka_IN", "One"));
        }
    }

    @Test
    void unsupportedLocaleIsReported() {
        assertError("TRANSLATION_UNSUPPORTED_LOCALE", service("MAIN"), request("en_IN", "One"));
        assertError("TRANSLATION_UNSUPPORTED_LOCALE", service("MAIN"), request("xx_IN", "One"));
    }

    @Test
    void invalidRequestsAreReported() {
        TranslationRequest noRequestInfo = request("ka_IN", "One");
        noRequestInfo.setRequestInfo(null);
        TranslationRequest noTenant = request("ka_IN", "One");
        noTenant.setTenantId(" ");
        TranslationRequest noMessages = request("ka_IN", "One");
        noMessages.setMessages(null);
        TranslationRequest noCode = request("ka_IN", "One");
        noCode.getMessages().get(0).setCode("");
        TranslationRequest nullMessage = request("ka_IN");
        nullMessage.getMessages().add(null);

        for (TranslationRequest request : List.of(noRequestInfo, noTenant, noMessages, noCode, nullMessage,
                request(null, "One"), request("ka_IN"), request("ka_IN", " "),
                request("ka_IN", "a".repeat(2001)), request("ka_IN", "a ".repeat(26).split(" ")))) {
            assertError("TRANSLATION_INVALID_REQUEST", service("MAIN"), request);
        }
    }

    @Test
    void theLargestAllowedRequestIsAccepted() {
        assertEquals(25, translate("a ".repeat(25).split(" ")).size());
        assertEquals(TranslationStatus.TRANSLATED, translate("a".repeat(2000)).get(0).getStatus());
    }

    private static void assertError(String code, TranslationService service, TranslationRequest request) {
        assertEquals(code, assertThrows(CustomException.class, () -> service.translate(request)).getCode());
    }
}
