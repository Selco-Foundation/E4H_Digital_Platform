package org.egov.field_planner.util;

import org.apache.commons.lang3.StringUtils;

import java.util.List;
import java.util.stream.Collectors;

/**
 * Shared helpers for the optional {@code searchText} ("contains", case-insensitive) filter on the
 * _search APIs. The user's text is only ever bound as a parameter, never concatenated into SQL.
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

    /**
     * Returns the bound "contains" pattern for the given search text, or {@code null} when the text
     * is blank (meaning no search-text condition should be added).
     */
    public static String containsPattern(String searchText) {
        if (StringUtils.isBlank(searchText)) {
            return null;
        }
        return "%" + escapeLike(searchText.trim()) + "%";
    }

    /**
     * Builds a bracketed OR group, one {@code ILIKE ? ESCAPE '\'} per column, e.g.
     * {@code ( fp.name ILIKE ? ESCAPE '\' )}. Bind {@link #containsPattern} once per column.
     */
    public static String ilikeAnyClause(List<String> columns) {
        return columns.stream()
                .map(column -> column + " ILIKE ? ESCAPE '\\'")
                .collect(Collectors.joining(" OR ", " ( ", " ) "));
    }

    /**
     * Appends the search-text OR group (without any leading AND/WHERE) and its parameters.
     * Returns {@code false} and appends nothing when the search text is blank.
     */
    public static boolean appendSearchTextClause(String searchText, List<String> columns,
                                                 StringBuilder query, List<Object> params) {
        String pattern = containsPattern(searchText);
        if (pattern == null) {
            return false;
        }
        query.append(ilikeAnyClause(columns));
        columns.forEach(column -> params.add(pattern));
        return true;
    }
}
