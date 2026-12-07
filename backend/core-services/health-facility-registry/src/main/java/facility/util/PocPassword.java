package facility.util;

/**
 * The default password of a facility POC user, derived from their name and mobile number.
 *
 * <p>The first 4 Latin letters of the name, first letter capitalised and the rest lower-case, then
 * {@code @}, then the first 4 digits of the mobile number: {@code Bharat} / {@code 6732564901}
 * gives {@code Bhar@6732}. This is the Livelihood platform's format.
 *
 * <p>A name with fewer than 2 Latin letters would come out under egov-user's 7-character minimum,
 * so more leading digits are taken until it reaches 7: {@code A} gives {@code A@67325}, a name with
 * no Latin letters gives {@code @673256}.
 */
public final class PocPassword {

    /** egov-user's {@code egov.user.pwd.pattern.min.length}. */
    static final int MIN_LENGTH = 7;

    private static final int NAME_LETTERS = 4;
    private static final int MIN_DIGITS = 4;

    private PocPassword() {
    }

    public static String derive(String name, String mobileNumber) {
        String letters = name == null ? "" : name.replaceAll("[^A-Za-z]", "");
        letters = letters.substring(0, Math.min(NAME_LETTERS, letters.length()));
        if (!letters.isEmpty()) {
            letters = Character.toUpperCase(letters.charAt(0)) + letters.substring(1).toLowerCase();
        }

        String digits = mobileNumber == null ? "" : mobileNumber.replaceAll("[^0-9]", "");
        int digitCount = Math.max(MIN_DIGITS, MIN_LENGTH - 1 - letters.length());
        return letters + "@" + digits.substring(0, Math.min(digitCount, digits.length()));
    }
}
