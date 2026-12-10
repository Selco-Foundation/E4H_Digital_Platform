package org.egov.translation.util;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Keeps placeholders such as {count} safe during translation. Engines translate or split them, but leave plain
 * numbers alone, so each placeholder is sent as a number (9001, 9002, ...) and put back afterwards.
 */
public final class PlaceholderUtil {

    private static final Pattern PLACEHOLDER =
            Pattern.compile("\\{\\{[^{}]+\\}\\}|\\$\\{[^{}]+\\}|\\{[^{}]+\\}|%[sdf]\\b");
    private static final Pattern LETTER = Pattern.compile("\\p{L}");
    private static final int FIRST_NUMBER = 9001;
    private static final int STEP = 100;

    private PlaceholderUtil() {
    }

    /** A line with its placeholders replaced, and what each number stands for. */
    public record Hidden(String text, Map<Integer, String> tokens) {
    }

    /** First number to use for a message: neither it nor the numbers after it may occur in the message. */
    public static int firstNumber(String message) {
        int count = (int) PLACEHOLDER.matcher(message).results().count();
        int first = FIRST_NUMBER;
        while (containsAny(message, first, count)) {
            first += Math.max(STEP, count);
        }
        return first;
    }

    private static boolean containsAny(String message, int first, int count) {
        for (int number = first; number < first + count; number++) {
            if (message.contains(String.valueOf(number))) {
                return true;
            }
        }
        return false;
    }

    public static Hidden hide(String line, int firstNumber) {
        Map<Integer, String> tokens = new LinkedHashMap<>();
        String text = PLACEHOLDER.matcher(line).replaceAll(match -> {
            int number = firstNumber + tokens.size();
            tokens.put(number, match.group());
            return String.valueOf(number);
        });
        return new Hidden(text, tokens);
    }

    /** Puts the placeholders back. Empty if any number is missing, repeated or joined to other digits. */
    public static Optional<String> restore(String translated, Map<Integer, String> tokens) {
        String result = translated;
        for (Map.Entry<Integer, String> token : tokens.entrySet()) {
            Pattern number = Pattern.compile("(?<!\\d)" + token.getKey() + "(?!\\d)");
            if (number.matcher(result).results().count() != 1) {
                return Optional.empty();
            }
            // quoteReplacement, because ${name} has a special meaning in a replacement
            result = number.matcher(result).replaceFirst(Matcher.quoteReplacement(token.getValue()));
        }
        return Optional.of(result);
    }

    /** False for blank lines and for lines with only placeholders, numbers or punctuation. */
    public static boolean hasWords(String line) {
        return LETTER.matcher(PLACEHOLDER.matcher(line).replaceAll("")).find();
    }
}
