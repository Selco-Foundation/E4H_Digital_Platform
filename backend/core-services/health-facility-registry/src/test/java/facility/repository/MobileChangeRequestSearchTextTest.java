package facility.repository;

import facility.web.models.MobileChangeRequestSearchCriteria;
import facility.web.models.MobileChangeRequestStatus;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

/** The CRM mobile change request queue search box: one text over request id, facility name and username. */
class MobileChangeRequestSearchTextTest {

    private static final String GROUP = " AND (id ILIKE ? ESCAPE '\\' OR facility_name ILIKE ? ESCAPE '\\'"
            + " OR user_name ILIKE ? ESCAPE '\\')";

    private static MobileChangeRequestSearchCriteria.MobileChangeRequestSearchCriteriaBuilder base() {
        return MobileChangeRequestSearchCriteria.builder().tenantId("in")
                .status(List.of(MobileChangeRequestStatus.PENDING));
    }

    @Test
    void noSearchTextLeavesTheWhereAndParamsUnchanged() {
        List<Object> params = new ArrayList<>();
        String where = MobileChangeRequestRepository.buildWhere(base().build(), params);
        List<Object> blankParams = new ArrayList<>();
        String blank = MobileChangeRequestRepository.buildWhere(base().searchText("  ").build(), blankParams);

        assertEquals(" WHERE 1=1 AND tenant_id = ? AND status IN (?)", where);
        assertEquals(where, blank);
        assertEquals(List.of("in", "PENDING"), params);
        assertEquals(params, blankParams);
        assertFalse(where.contains("ILIKE"));
    }

    @Test
    void searchTextAddsOneBracketedOrGroupAfterTheCeiling() {
        List<Object> params = new ArrayList<>();
        String where = MobileChangeRequestRepository.buildWhere(
                base().boundaryCodeCeiling(Set.of("B1")).searchText("  Ravi ").build(), params);

        assertEquals(" WHERE 1=1 AND tenant_id = ? AND status IN (?) AND boundary_code = ANY (?::text[])" + GROUP, where);
        assertEquals(List.of("in", "PENDING", "{\"B1\"}", "%Ravi%", "%Ravi%", "%Ravi%"), params);
    }

    @Test
    void wildcardsAndBackslashAreMatchedLiterally() {
        List<Object> params = new ArrayList<>();
        MobileChangeRequestRepository.buildWhere(
                MobileChangeRequestSearchCriteria.builder().searchText("50%_a\\b").build(), params);

        assertEquals(List.of("%50\\%\\_a\\\\b%", "%50\\%\\_a\\\\b%", "%50\\%\\_a\\\\b%"), params);
    }
}
