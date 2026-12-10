package org.egov.translation.config;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class TranslationConfigurationTest {

    @Test
    void readsPairs() {
        assertEquals(Map.of("hi_IN", "hi", "ka_IN", "kn"), TranslationConfiguration.parsePairs("hi_IN:hi, ka_IN:kn"));
    }

    @Test
    void emptyTextGivesNoPairs() {
        assertTrue(TranslationConfiguration.parsePairs("").isEmpty());
        assertTrue(TranslationConfiguration.parsePairs(null).isEmpty());
    }

    @ParameterizedTest
    @ValueSource(strings = {"hi_IN", "hi_IN:", ":hi", "hi_IN:hi:x", "hi_IN:hi,,ka_IN:kn"})
    void malformedTextIsRefused(String text) {
        assertThrows(IllegalArgumentException.class, () -> TranslationConfiguration.parsePairs(text));
    }
}
