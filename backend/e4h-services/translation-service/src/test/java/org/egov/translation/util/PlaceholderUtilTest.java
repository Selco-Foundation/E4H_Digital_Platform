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
    void percentPlaceholderFollowedByLettersIsProtected() {
        Hidden hidden = PlaceholderUtil.hide("Hello %sname", 9001);

        assertEquals("Hello 9001name", hidden.text());
        assertEquals(Optional.of("नमस्ते %sname"), PlaceholderUtil.restore("नमस्ते 9001name", hidden));
        assertTrue(PlaceholderUtil.restore("नमस्ते name", hidden).isEmpty());
    }

    @Test
    void placeholdersNextToEachOtherOrToDigitsAreKeptApart() {
        Hidden joined = PlaceholderUtil.hide("Hello {a}{b}", 9001);
        assertEquals("Hello 9001 9002", joined.text());
        assertEquals(Optional.of("नमस्ते {a}{b}"), PlaceholderUtil.restore("नमस्ते 9001 9002", joined));

        Hidden digit = PlaceholderUtil.hide("Hello {a}2 and 3{b}", 9001);
        assertEquals("Hello 9001 2 and 3 9002", digit.text());
        assertEquals(Optional.of("नमस्ते {a}2 और 3{b}"), PlaceholderUtil.restore("नमस्ते 9001 2 और 3 9002", digit));
    }

    @Test
    void separatedPlaceholdersAreRestoredWhenTheEngineMovesThem() {
        Hidden joined = PlaceholderUtil.hide("{a}{b} done", 9001);
        assertEquals(Optional.of("हो गया {b} {a}"), PlaceholderUtil.restore("हो गया 9002 9001", joined));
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
