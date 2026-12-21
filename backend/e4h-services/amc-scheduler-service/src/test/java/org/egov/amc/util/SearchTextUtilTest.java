package org.egov.amc.util;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class SearchTextUtilTest {

    @Test
    @DisplayName("blank search text yields no pattern")
    void blankTextHasNoPattern() {
        assertNull(SearchTextUtil.containsPattern(null));
        assertNull(SearchTextUtil.containsPattern(""));
        assertNull(SearchTextUtil.containsPattern("   "));
    }

    @Test
    @DisplayName("search text is trimmed and wrapped for a contains match")
    void textIsTrimmedAndWrapped() {
        assertEquals("%phc%", SearchTextUtil.containsPattern("  phc "));
    }

    @Test
    @DisplayName("LIKE wildcards and the escape character are matched literally")
    void wildcardsAreEscaped() {
        assertEquals("50\\%", SearchTextUtil.escapeLike("50%"));
        assertEquals("HC\\_1", SearchTextUtil.escapeLike("HC_1"));
        assertEquals("a\\\\b", SearchTextUtil.escapeLike("a\\b"));
        // backslash escaped first, so the escapes added for % and _ are not doubled
        assertEquals("%\\\\\\%\\_%", SearchTextUtil.containsPattern("\\%_"));
    }

    @Test
    @DisplayName("one bracketed OR group with one placeholder per column")
    void clauseHasOnePlaceholderPerColumn() {
        assertEquals(" ( a ILIKE ? ESCAPE '\\' OR b ILIKE ? ESCAPE '\\' ) ",
                SearchTextUtil.ilikeAnyClause("a", "b"));
    }
}
