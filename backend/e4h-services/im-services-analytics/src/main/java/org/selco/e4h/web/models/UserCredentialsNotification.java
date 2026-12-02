package org.selco.e4h.web.models;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.ToString;

import java.util.List;

/**
 * A user's login details to email, published by vendor-registry when it creates a user or an
 * administrator resets their password.
 *
 * Carries a plaintext password: never log one of these whole.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonIgnoreProperties(ignoreUnknown = true)
public class UserCredentialsNotification {

    public static final String ACCOUNT_CREATED = "ACCOUNT_CREATED";
    public static final String PASSWORD_RESET = "PASSWORD_RESET";
    public static final String DEFAULT_PLATFORM = "E4H Management Hub";

    /** {@link #ACCOUNT_CREATED} or {@link #PASSWORD_RESET}. */
    private String type;

    private String email;

    private String name;

    private String organisationName;

    private String role;

    /**
     * Where the user's roles log in ("E4H Management Hub", "Field Assist Application",
     * "Saura-eMitra"), distinct, as vendor-registry resolved them from OrgRoleGroups.
     */
    private List<String> platforms;

    private String userName;

    @ToString.Exclude
    private String password;

    /** The platforms, or E4H Management Hub for an event from before platforms were sent. */
    public List<String> platformsOrDefault() {
        List<String> named = platforms == null ? List.of() : platforms.stream()
                .filter(p -> p != null && !p.isBlank()).map(String::trim).distinct().toList();
        return named.isEmpty() ? List.of(DEFAULT_PLATFORM) : named;
    }

    public boolean isReset() {
        return PASSWORD_RESET.equalsIgnoreCase(type);
    }
}
