package org.egov.translation.util;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Keeps placeholders such as {count} safe during translation. Engines translate or split them, but leave plain
 * numbers alone, so each placeholder is sent as a number (9001, 9002, ...) and put back afterwards. A number that would
 * touch a digit or another placeholder ({a}{b}, {a}2) gets a space on that side, which is removed again on restore.
 */
public final class PlaceholderUtil {

    private static final Pattern PLACEHOLDER =
            Pattern.compile("\\{\\{[^{}]+\\}\\}|\\$\\{[^{}]+\\}|\\{[^{}]+\\}|(?<!\\d)%[sdf]");
    private static final Pattern LETTER = Pattern.compile("\\p{L}");
    private static final int FIRST_NUMBER = 9001;
    private static final int STEP = 100;

    private PlaceholderUtil() {
    }

    /**
     * A line with its placeholders replaced, and what each number stands for. spaceBefore / spaceAfter: numbers that
     * got a separating space on that side, to be removed on restore.
     */
    public record Hidden(String text, Map<Integer, String> tokens, Set<Integer> spaceBefore, Set<Integer> spaceAfter) {

        public Hidden(String text, Map<Integer, String> tokens) {
            this(text, tokens, Set.of(), Set.of());
        }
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
        Set<Integer> spaceBefore = new HashSet<>();
        Set<Integer> spaceAfter = new HashSet<>();
        StringBuilder text = new StringBuilder();
        Matcher matcher = PLACEHOLDER.matcher(line);
        int end = 0;
        while (matcher.find()) {
            text.append(line, end, matcher.start());
            int number = firstNumber + tokens.size();
            tokens.put(number, matcher.group());
            // a digit or the previous placeholder's number right before: separate them
            if (!text.isEmpty() && Character.isDigit(text.charAt(text.length() - 1))) {
                text.append(' ');
                spaceBefore.add(number);
            }
            text.append(number);
            if (matcher.end() < line.length() && Character.isDigit(line.charAt(matcher.end()))) {
                text.append(' ');
                spaceAfter.add(number);
            }
            end = matcher.end();
        }
        text.append(line, end, line.length());
        return new Hidden(text.toString(), tokens, spaceBefore, spaceAfter);
    }

    /** Puts the placeholders back. Empty if any number is missing, repeated or joined to other digits. */
    public static Optional<String> restore(String translated, Map<Integer, String> tokens) {
        return restore(translated, new Hidden("", tokens));
    }

    /**
     * As above, and removes the separating spaces hide added, so the placeholders touch again as in the source. A space
     * is removed only while it still sits between two digits, i.e. the engine kept the two parts together.
     */
    public static Optional<String> restore(String translated, Hidden hidden) {
        List<int[]> spans = new ArrayList<>();
        List<String> values = new ArrayList<>();
        for (Map.Entry<Integer, String> token : hidden.tokens().entrySet()) {
            Matcher matcher = Pattern.compile("(?<!\\d)" + token.getKey() + "(?!\\d)").matcher(translated);
            if (!matcher.find()) {
                return Optional.empty();
            }
            int start = matcher.start();
            int end = matcher.end();
            if (matcher.find()) {
                return Optional.empty();
            }
            if (hidden.spaceBefore().contains(token.getKey()) && start >= 2 && translated.charAt(start - 1) == ' '
                    && Character.isDigit(translated.charAt(start - 2))) {
                start--;
            }
            if (hidden.spaceAfter().contains(token.getKey()) && end + 1 < translated.length()
                    && translated.charAt(end) == ' ' && Character.isDigit(translated.charAt(end + 1))) {
                end++;
            }
            spans.add(new int[] {start, end, values.size()});
            values.add(token.getValue());
        }
        // replace from the end, so the earlier positions stay valid
        spans.sort((a, b) -> Integer.compare(b[0], a[0]));
        StringBuilder result = new StringBuilder(translated);
        for (int[] span : spans) {
            result.replace(span[0], span[1], values.get(span[2]));
        }
        return Optional.of(result.toString());
    }

    /** False for blank lines and for lines with only placeholders, numbers or punctuation. */
    public static boolean hasWords(String line) {
        return LETTER.matcher(PLACEHOLDER.matcher(line).replaceAll("")).find();
    }
}
