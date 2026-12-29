package facility.repository;

import facility.web.models.MobileChangeRequestSearchCriteria;
import facility.web.models.MobileChangeRequestStatus;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.Arrays;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

/**
 * The CRM mobile change request queue search box: one text over request id, facility name and
 * username. Driven through the public {@code count} so the WHERE builder can stay private.
 */
class MobileChangeRequestSearchTextTest {

    private static final String COUNT = "SELECT COUNT(1) FROM facility_mobile_change_request";
    private static final String GROUP = " AND (id ILIKE ? ESCAPE '\\' OR facility_name ILIKE ? ESCAPE '\\'"
            + " OR user_name ILIKE ? ESCAPE '\\')";

    /** Records the SQL and arguments the repository hands to JDBC instead of running them. */
    private static class RecordingJdbcTemplate extends JdbcTemplate {
        String sql;
        List<Object> args;

        @Override
        @SuppressWarnings("unchecked")
        public <T> T queryForObject(String sql, Class<T> requiredType, Object... args) {
            this.sql = sql;
            this.args = Arrays.asList(args);
            return (T) Integer.valueOf(0);
        }
    }

    private final RecordingJdbcTemplate jdbc = new RecordingJdbcTemplate();
    private final MobileChangeRequestRepository repository = new MobileChangeRequestRepository(jdbc);

    private static MobileChangeRequestSearchCriteria.MobileChangeRequestSearchCriteriaBuilder base() {
        return MobileChangeRequestSearchCriteria.builder().tenantId("in")
                .status(List.of(MobileChangeRequestStatus.PENDING));
    }

    @Test
    void noSearchTextLeavesTheWhereAndParamsUnchanged() {
        repository.count(base().build());
        String sql = jdbc.sql;
        List<Object> params = jdbc.args;

        repository.count(base().searchText("  ").build());

        assertEquals(COUNT + " WHERE 1=1 AND tenant_id = ? AND status IN (?)", sql);
        assertEquals(sql, jdbc.sql);
        assertEquals(List.of("in", "PENDING"), params);
        assertEquals(params, jdbc.args);
        assertFalse(sql.contains("ILIKE"));
    }

    @Test
    void searchTextAddsOneBracketedOrGroupAfterTheCeiling() {
        repository.count(base().boundaryCodeCeiling(Set.of("B1")).searchText("  Ravi ").build());

        assertEquals(COUNT + " WHERE 1=1 AND tenant_id = ? AND status IN (?) AND boundary_code = ANY (?::text[])"
                + GROUP, jdbc.sql);
        assertEquals(List.of("in", "PENDING", "{\"B1\"}", "%Ravi%", "%Ravi%", "%Ravi%"), jdbc.args);
    }

    @Test
    void wildcardsAndBackslashAreMatchedLiterally() {
        repository.count(MobileChangeRequestSearchCriteria.builder().searchText("50%_a\\b").build());

        assertEquals(List.of("%50\\%\\_a\\\\b%", "%50\\%\\_a\\\\b%", "%50\\%\\_a\\\\b%"), jdbc.args);
    }
}
