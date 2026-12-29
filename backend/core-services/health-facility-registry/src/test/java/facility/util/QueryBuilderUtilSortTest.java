package facility.util;

import static org.junit.jupiter.api.Assertions.assertEquals;

import facility.web.models.FacilityBulkSearchCriteria;
import org.junit.jupiter.api.Test;

class QueryBuilderUtilSortTest {

    private static String orderBy(String sortBy, String sortOrder) {
        FacilityBulkSearchCriteria criteria = FacilityBulkSearchCriteria.builder()
                .sortBy(sortBy)
                .sortOrder(sortOrder)
                .build();
        return QueryBuilderUtil.buildBulkSearchOrderBy(criteria);
    }

    @Test
    void sortsByUpdatedDateNewestFirstWhenNothingIsAsked() {
        assertEquals(" ORDER BY fac.updated_at DESC  NULLS LAST, fac.id ASC ", orderBy(null, null));
    }

    @Test
    void sortsByNameIgnoringCase() {
        assertEquals(" ORDER BY LOWER(fac.facility_name) ASC  NULLS LAST, fac.id ASC ", orderBy("facilityName", "ASC"));
        assertEquals(" ORDER BY LOWER(fac.facility_name) DESC  NULLS LAST, fac.id ASC ", orderBy("facility_name", null));
    }

    @Test
    void keepsTheCreatedDateSortTheBatchJobsSend() {
        assertEquals(" ORDER BY fac.created_at ASC  NULLS LAST, fac.id ASC ", orderBy("created_at", "asc"));
        assertEquals(" ORDER BY fac.created_at ASC  NULLS LAST, fac.id ASC ", orderBy("createdAt", "asc"));
    }

    @Test
    void neverPutsTheRequestTextIntoTheQuery() {
        assertEquals(" ORDER BY fac.updated_at DESC  NULLS LAST, fac.id ASC ",
                orderBy("facility_name; DROP TABLE facility", "desc; --"));
    }
}
