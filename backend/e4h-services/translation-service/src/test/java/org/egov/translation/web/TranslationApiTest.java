package org.egov.translation.web;

import org.egov.translation.config.TranslationConfiguration;
import org.egov.translation.provider.TranslationProvider;
import org.egov.translation.service.LanguageCatalog;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.time.Clock;
import java.time.Instant;
import java.util.List;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The whole application with tracer, a stub engine, and a language list instead of MDMS. */
@SpringBootTest(properties = {
        "translation.provider.default=STUB",
        "translation.bhashini.key="
})
@AutoConfigureMockMvc
class TranslationApiTest {

    @TestConfiguration
    static class StubEngine {
        /** ka_IN uses the default engine; hi_IN names BHASHINI, which has no key here. */
        @Bean
        @Primary
        LanguageCatalog testLanguages(TranslationConfiguration config) {
            return new LanguageCatalog(config, tenant -> List.of(
                    new LanguageCatalog.Language("ka_IN", "kn", null, false),
                    new LanguageCatalog.Language("hi_IN", "hi", "BHASHINI", false)), Clock.systemUTC());
        }

        @Bean
        TranslationProvider stubProvider() {
            return new TranslationProvider() {
                @Override
                public String name() {
                    return "STUB";
                }

                @Override
                public boolean isConfigured() {
                    return true;
                }

                @Override
                public List<String> translate(List<String> lines, String targetLanguage, Instant deadline) {
                    return lines.stream().map(line -> targetLanguage + " " + line).toList();
                }
            };
        }
    }

    @Autowired
    private MockMvc mvc;

    private ResultActions call(String body) throws Exception {
        return mvc.perform(post("/v1/_translate").contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static String body(String requestInfo, String locale) {
        return """
                {"RequestInfo": %s, "tenantId": "livelihood", "targetLocale": "%s", "unknownField": 1,
                 "Messages": [{"code": "IM_MAX", "module": "rainmaker-im", "message": "Max {MAX_COUNT} characters"}]}
                """.formatted(requestInfo, locale);
    }

    private static final String REQUEST_INFO = """
            {"apiId": "Rainmaker", "msgId": "1|en_IN", "authToken": "x", "plainAccessRequest": {},
             "userInfo": {"uuid": "user-1", "roles": [{"code": "LOC_ADMIN"}]}}""";

    @Test
    void returnsSuggestionsInThePlatformFormat() throws Exception {
        call(body(REQUEST_INFO, "ka_IN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ResponseInfo.status").value("successful"))
                .andExpect(jsonPath("$.provider").value("STUB"))
                .andExpect(jsonPath("$.Translations.length()").value(1))
                .andExpect(jsonPath("$.Translations[0].code").value("IM_MAX"))
                .andExpect(jsonPath("$.Translations[0].module").value("rainmaker-im"))
                .andExpect(jsonPath("$.Translations[0].locale").value("ka_IN"))
                .andExpect(jsonPath("$.Translations[0].message").value("kn Max {MAX_COUNT} characters"))
                .andExpect(jsonPath("$.Translations[0].status").value("TRANSLATED"));
    }

    @Test
    void errorsUseThePlatformFormat() throws Exception {
        call(body("null", "ka_IN")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.Errors[0].code").value("TRANSLATION_INVALID_REQUEST"));
        call(body(REQUEST_INFO, "en_IN")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.Errors[0].code").value("TRANSLATION_UNSUPPORTED_LOCALE"));
        call(body(REQUEST_INFO, "hi_IN")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.Errors[0].code").value("TRANSLATION_PROVIDER_NOT_CONFIGURED"));
        call("{not json").andExpect(status().isBadRequest()).andExpect(jsonPath("$.Errors[0].code").exists());
    }

    @Test
    void healthIsUpWithoutAKey() throws Exception {
        mvc.perform(get("/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
    }
}
