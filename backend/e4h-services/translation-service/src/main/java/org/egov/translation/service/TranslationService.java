package org.egov.translation.service;

import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.egov.translation.config.TranslationConfiguration;
import org.egov.translation.provider.TranslationProvider;
import org.egov.translation.provider.TranslationProviderException;
import org.egov.translation.util.PlaceholderUtil;
import org.egov.translation.util.PlaceholderUtil.Hidden;
import org.egov.translation.util.ResponseInfoFactory;
import org.egov.translation.web.models.Message;
import org.egov.translation.web.models.Translation;
import org.egov.translation.web.models.TranslationRequest;
import org.egov.translation.web.models.TranslationResponse;
import org.egov.translation.web.models.TranslationStatus;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@Slf4j
public class TranslationService {

    static final String PROVIDER_NOT_CONFIGURED = "TRANSLATION_PROVIDER_NOT_CONFIGURED";

    private final TranslationConfiguration config;
    private final TranslationRequestValidator validator;
    private final List<TranslationProvider> providers;

    public TranslationService(TranslationConfiguration config, TranslationRequestValidator validator,
                              List<TranslationProvider> providers) {
        this.config = config;
        this.validator = validator;
        this.providers = providers;
    }

    public TranslationResponse translate(TranslationRequest request) {
        Instant start = Instant.now();
        LanguageCatalog.Language language = validator.validate(request);
        String locale = request.getTargetLocale();
        TranslationProvider provider = chooseProvider(language);

        List<List<Line>> linesByMessage = request.getMessages().stream()
                .map(message -> toLines(message.getMessage()))
                .toList();
        translateLines(linesByMessage.stream().flatMap(List::stream).filter(line -> line.send).toList(),
                provider, language.engineCode(), start.plusMillis(config.getDeadlineMs()));

        List<Translation> translations = new ArrayList<>();
        for (int i = 0; i < linesByMessage.size(); i++) {
            translations.add(toTranslation(request.getMessages().get(i), locale, linesByMessage.get(i)));
        }
        logSummary(request.getRequestInfo(), locale, provider, translations, start);
        return TranslationResponse.builder()
                .responseInfo(ResponseInfoFactory.success(request.getRequestInfo()))
                .provider(provider.name())
                .translations(translations)
                .build();
    }

    private TranslationProvider chooseProvider(LanguageCatalog.Language language) {
        String name = language.engine() == null || language.engine().isBlank()
                ? config.getDefaultProvider() : language.engine();
        return providers.stream()
                .filter(provider -> provider.name().equalsIgnoreCase(name) && provider.isConfigured())
                .findFirst()
                .orElseThrow(() -> {
                    log.error("Translation engine {} is unknown or has no credentials", name);
                    return new CustomException(PROVIDER_NOT_CONFIGURED, "Translation is not set up for this language");
                });
    }

    /** Engines drop line breaks, so each line is translated on its own. */
    private static List<Line> toLines(String message) {
        String text = message.replace("\r\n", "\n");
        int number = PlaceholderUtil.firstNumber(text);
        List<Line> lines = new ArrayList<>();
        for (String original : text.split("\n", -1)) {
            Line line = new Line(original, PlaceholderUtil.hide(original, number));
            number += line.hidden.tokens().size();
            lines.add(line);
        }
        return lines;
    }

    private void translateLines(List<Line> lines, TranslationProvider provider, String language, Instant deadline) {
        for (int from = 0; from < lines.size(); from += config.getBatchSize()) {
            List<Line> batch = lines.subList(from, Math.min(from + config.getBatchSize(), lines.size()));
            try {
                List<String> results = provider.translate(
                        batch.stream().map(line -> line.hidden.text().strip()).toList(), language, deadline);
                if (results.size() != batch.size()) {
                    throw new TranslationProviderException("wrong number of lines returned");
                }
                for (int i = 0; i < batch.size(); i++) {
                    batch.get(i).result = results.get(i);
                }
            } catch (TranslationProviderException e) {
                // these lines keep an empty result, so their messages become FAILED
                log.error("Batch of {} lines not translated: language={} problem={}",
                        batch.size(), language, e.getMessage());
            }
        }
    }

    private static Translation toTranslation(Message message, String locale, List<Line> lines) {
        Translation.TranslationBuilder translation = Translation.builder()
                .code(message.getCode()).module(message.getModule()).locale(locale);
        if (lines.stream().anyMatch(Line::failed)) {
            return translation.status(TranslationStatus.FAILED).build();
        }
        List<Optional<String>> finished = lines.stream().map(Line::finish).toList();
        if (finished.stream().anyMatch(Optional::isEmpty)) {
            return translation.status(TranslationStatus.PLACEHOLDER_MISMATCH).build();
        }
        return translation.status(TranslationStatus.TRANSLATED)
                .message(finished.stream().map(Optional::get).collect(Collectors.joining("\n")))
                .build();
    }

    /** Never logs message texts. */
    private static void logSummary(RequestInfo requestInfo, String locale, TranslationProvider provider,
                                   List<Translation> translations, Instant start) {
        log.info("translate user={} locale={} engine={} messages={} translated={} mismatch={} failed={} ms={}",
                requestInfo.getUserInfo() == null ? null : requestInfo.getUserInfo().getUuid(),
                locale, provider.name(), translations.size(),
                count(translations, TranslationStatus.TRANSLATED),
                count(translations, TranslationStatus.PLACEHOLDER_MISMATCH),
                count(translations, TranslationStatus.FAILED),
                Duration.between(start, Instant.now()).toMillis());
    }

    private static long count(List<Translation> translations, TranslationStatus status) {
        return translations.stream().filter(translation -> translation.getStatus() == status).count();
    }

    /** One line of a message. Lines without words are kept as they are and not sent. */
    private static final class Line {
        private final String original;
        private final Hidden hidden;
        private final boolean send;
        private String result;

        private Line(String original, Hidden hidden) {
            this.original = original;
            this.hidden = hidden;
            this.send = PlaceholderUtil.hasWords(original);
        }

        private boolean failed() {
            return send && (result == null || result.isBlank());
        }

        private Optional<String> finish() {
            if (!send) {
                return Optional.of(original);
            }
            String stripped = original.strip();
            int start = original.indexOf(stripped);
            String before = original.substring(0, start);
            String after = original.substring(start + stripped.length());
            return PlaceholderUtil.restore(result.strip(), hidden.tokens()).map(text -> before + text + after);
        }
    }
}
