package org.egov.activity.util;

import java.util.List;
import java.util.stream.Collectors;

/**
 * The free-text "contains" search shared by this service's _search query builders.
 *
 * One box, matched case-insensitively against several text columns. The user's text is always
 * bound as a parameter, never written into the SQL.
 */
public final class SearchTextUtil {

    private SearchTextUtil() {
    }

    /**
     * Escapes LIKE wildcards so the text is matched literally: a search for {@code 50%} or
     * {@code HC_1} finds those characters rather than treating them as patterns. The backslash is
     * the escape character, so it is escaped first.
     */
    public static String escapeLike(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    /** {@code %<trimmed, escaped text>%}, ready to bind against {@link #containsClause}. */
    public static String containsPattern(String searchText) {
        return "%" + escapeLike(searchText.trim()) + "%";
    }

    /**
     * {@code ( col1 ILIKE ? ESCAPE '\' OR col2 ILIKE ? ESCAPE '\' ... )} - bracketed, so the ORs stay
     * inside this one condition and every other filter still ANDs around it. Bind
     * {@link #containsPattern} once per column.
     */
    public static String containsClause(List<String> columns) {
        return columns.stream()
                .map(column -> column + " ILIKE ? ESCAPE '\\'")
                .collect(Collectors.joining(" OR ", " ( ", " ) "));
    }
}
