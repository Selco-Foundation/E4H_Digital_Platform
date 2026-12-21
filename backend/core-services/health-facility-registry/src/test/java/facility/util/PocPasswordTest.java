package facility.util;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class PocPasswordTest {

    @Test
    @DisplayName("first 4 letters capitalised, @, first 4 digits - Livelihood's format")
    void livelihoodFormat() {
        assertEquals("Bhar@6732", PocPassword.derive("Bharat", "6732564901"));
        assertEquals("Rame@9876", PocPassword.derive("RAMESH kumar", "9876543210"));
    }

    @Test
    @DisplayName("non-letters in the name are skipped, non-digits in the mobile are skipped")
    void stripsNoise() {
        assertEquals("Dran@9876", PocPassword.derive("Dr. Anand", "98765-43210"));
    }

    @Test
    @DisplayName("two or three letters still clear the 7-character minimum with 4 digits")
    void shortButValidNames() {
        assertEquals("Al@9876", PocPassword.derive("Al", "9876543210"));
        assertEquals("Ali@9876", PocPassword.derive("Ali", "9876543210"));
    }

    @Test
    @DisplayName("fewer than 2 letters are padded with more digits up to 7 characters")
    void padsShortNames() {
        assertEquals("A@98765", PocPassword.derive("A", "9876543210"));
        assertEquals("@987654", PocPassword.derive("रमेश", "9876543210"));
        assertEquals("@987654", PocPassword.derive(null, "9876543210"));
    }

    @Test
    @DisplayName("every result meets egov-user's pattern: a digit, a special character, 7-15 chars")
    void meetsEgovUserPolicy() {
        for (String name : new String[]{"Bharat", "Al", "A", "", null}) {
            String password = PocPassword.derive(name, "9876543210");
            assertTrue(password.length() >= PocPassword.MIN_LENGTH && password.length() <= 15, password);
            assertTrue(password.matches("((?=.*\\d)(?=.*[^A-Za-z0-9\\s])(?=\\S+$).*$)"), password);
        }
    }

    @Test
    @DisplayName("a mobile with too few digits uses the digits there are, as Livelihood does")
    void shortMobileUsesWhatIsThere() {
        assertEquals("Bhar@987", PocPassword.derive("Bharat", "987"));
        assertEquals("Bhar@", PocPassword.derive("Bharat", null));
    }
}
