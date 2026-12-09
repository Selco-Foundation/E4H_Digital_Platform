package org.egov.amc.util;

import org.apache.commons.lang3.StringUtils;

/**
 * Shared pieces of the free-text {@code searchText} filter on the _search APIs: a "contains",
 * case-insensitive match over a handful of user-visible text columns. The user's text is always
 * bound as a parameter, never concatenated into the SQL.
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
     * The bind value for a "contains" match, or null when there is nothing to search for
     * (null, empty or whitespace only) - in which case no clause should be added at all.
     */
    public static String containsPattern(String searchText) {
        if (StringUtils.isBlank(searchText)) {
            return null;
        }
        return "%" + escapeLike(searchText.trim()) + "%";
    }

    /**
     * Builds {@code ( col1 ILIKE ? ESCAPE '\' OR col2 ILIKE ? ESCAPE '\' ... )}, one placeholder per
     * column. Bracketed so the ORs stay inside this one condition and every other filter still ANDs
     * around it. Columns are fixed SQL expressions chosen by the caller, never user input.
     */
    public static String ilikeAnyClause(String... columns) {
        StringBuilder clause = new StringBuilder(" ( ");
        for (int i = 0; i < columns.length; i++) {
            if (i > 0) {
                clause.append(" OR ");
            }
            clause.append(columns[i]).append(" ILIKE ? ESCAPE '\\'");
        }
        return clause.append(" ) ").toString();
    }
}
