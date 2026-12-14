package org.egov.activity.util;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SearchTextUtilTest {

    @Test
    @DisplayName("backslash is escaped first, then % and _")
    void escapeLike() {
        assertEquals("plain", SearchTextUtil.escapeLike("plain"));
        assertEquals("50\\%", SearchTextUtil.escapeLike("50%"));
        assertEquals("HC\\_1", SearchTextUtil.escapeLike("HC_1"));
        assertEquals("a\\\\\\%", SearchTextUtil.escapeLike("a\\%"));
    }

    @Test
    @DisplayName("the pattern is trimmed, escaped and wrapped for contains")
    void containsPattern() {
        assertEquals("%ab\\_c%", SearchTextUtil.containsPattern("  ab_c "));
    }

    @Test
    @DisplayName("the clause is one bracketed OR group with a placeholder per column")
    void containsClause() {
        assertEquals(" ( a.x ILIKE ? ESCAPE '\\' OR b.y ILIKE ? ESCAPE '\\' ) ",
                SearchTextUtil.containsClause(List.of("a.x", "b.y")));
    }
}
