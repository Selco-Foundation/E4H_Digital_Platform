package org.egov.translation.service;

import lombok.RequiredArgsConstructor;
import org.egov.tracer.model.CustomException;
import org.egov.translation.config.TranslationConfiguration;
import org.egov.translation.web.models.Message;
import org.egov.translation.web.models.TranslationRequest;
import org.springframework.stereotype.Component;

/** Checked here and not with @Valid, because tracer gives each @Valid error a code of its own. */
@Component
@RequiredArgsConstructor
public class TranslationRequestValidator {

    static final String INVALID_REQUEST = "TRANSLATION_INVALID_REQUEST";
    static final String UNSUPPORTED_LOCALE = "TRANSLATION_UNSUPPORTED_LOCALE";

    private final TranslationConfiguration config;
    private final LanguageCatalog catalog;

    /** Returns the language to translate to. */
    public LanguageCatalog.Language validate(TranslationRequest request) {
        require(request.getRequestInfo() != null, "RequestInfo is required");
        require(hasText(request.getTenantId()), "tenantId is required");
        require(hasText(request.getTargetLocale()), "targetLocale is required");
        require(request.getMessages() != null && !request.getMessages().isEmpty(), "Messages is required");
        require(request.getMessages().size() <= config.getMaxMessages(),
                "At most " + config.getMaxMessages() + " messages are allowed");
        for (Message message : request.getMessages()) {
            require(message != null && hasText(message.getCode()) && hasText(message.getModule())
                    && hasText(message.getMessage()), "Every message needs code, module and message");
            require(message.getMessage().length() <= config.getMaxMessageLength(),
                    "A message can have at most " + config.getMaxMessageLength() + " characters");
        }
        return catalog.find(request.getTenantId(), request.getTargetLocale())
                .orElseThrow(() -> new CustomException(UNSUPPORTED_LOCALE, "This targetLocale cannot be translated to"));
    }

    private static boolean hasText(String text) {
        return text != null && !text.isBlank();
    }

    private static void require(boolean valid, String problem) {
        if (!valid) {
            throw new CustomException(INVALID_REQUEST, problem);
        }
    }
}
