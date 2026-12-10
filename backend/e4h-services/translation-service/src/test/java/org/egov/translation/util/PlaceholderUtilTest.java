package org.egov.translation.util;

import org.egov.translation.util.PlaceholderUtil.Hidden;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PlaceholderUtilTest {

    @ParameterizedTest
    @ValueSource(strings = {"{name}", "{{name}}", "${name}", "{MAX_COUNT}", "{0}", "%s", "%d", "%f"})
    void hidesAndRestoresEveryForm(String placeholder) {
        Hidden hidden = PlaceholderUtil.hide("Value " + placeholder + " here", 9001);

        assertEquals("Value 9001 here", hidden.text());
        assertEquals(Optional.of("यहाँ " + placeholder + " मान"),
                PlaceholderUtil.restore("यहाँ 9001 मान", hidden.tokens()));
    }

    @Test
    void samePlaceholderTwiceGetsTwoNumbers() {
        Hidden hidden = PlaceholderUtil.hide("{a} and {a}", 9001);

        assertEquals("9001 and 9002", hidden.text());
        assertEquals(Optional.of("{a} और {a}"), PlaceholderUtil.restore("9001 और 9002", hidden.tokens()));
    }

    @Test
    void numbersMayComeBackInAnotherOrder() {
        Hidden hidden = PlaceholderUtil.hide("{a} of {b}", 9001);

        assertEquals(Optional.of("{b} में से {a}"), PlaceholderUtil.restore("9002 में से 9001", hidden.tokens()));
    }

    @ParameterizedTest
    @ValueSource(strings = {"no number", "9001 9001", "90011", "19001"})
    void lostRepeatedOrJoinedNumberIsRefused(String translated) {
        assertTrue(PlaceholderUtil.restore(translated, Map.of(9001, "{a}")).isEmpty());
    }

    @Test
    void numberNextToLettersIsAccepted() {
        assertEquals(Optional.of("{a}ರಲ್ಲಿ"), PlaceholderUtil.restore("9001ರಲ್ಲಿ", Map.of(9001, "{a}")));
    }

    @Test
    void numberingAvoidsNumbersInTheMessage() {
        assertEquals(9001, PlaceholderUtil.firstNumber("Error {code}"));
        assertEquals(9101, PlaceholderUtil.firstNumber("Error 9001 {code}"));
        assertEquals(9101, PlaceholderUtil.firstNumber("Error 9002 {code} {name}"));
        assertEquals(9001, PlaceholderUtil.firstNumber("Error 9001 without placeholders"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"100%", "50% off", "20%discount", "plain text", "{}"})
    void otherTextIsNotAPlaceholder(String text) {
        Hidden hidden = PlaceholderUtil.hide(text, 9001);

        assertEquals(text, hidden.text());
        assertTrue(hidden.tokens().isEmpty());
    }

    @Test
    void knowsWhichLinesHaveWords() {
        assertTrue(PlaceholderUtil.hasWords("Date: {date}"));
        assertFalse(PlaceholderUtil.hasWords("{url}"));
        assertFalse(PlaceholderUtil.hasWords("  - 12/5"));
        assertFalse(PlaceholderUtil.hasWords(""));
    }
}
