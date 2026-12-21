package org.egov.asset.service;

import org.egov.asset.mapper.AssetRowMapper;
import org.egov.asset.mapper.DocumentRowMapper;
import org.egov.asset.repository.AssetRepository;
import org.egov.asset.util.FacilityUtil;
import org.egov.asset.util.IdgenUtil;
import org.egov.asset.util.ResponseInfoFactory;
import org.egov.asset.web.models.Asset;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;

import java.util.Arrays;
import java.util.Collections;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AssetServiceSearchTextTest {

    private static final String SEARCH_CLAUSE = " AND (asset_id ILIKE ? ESCAPE '\\' OR serial_number ILIKE ? ESCAPE '\\'"
            + " OR model_number ILIKE ? ESCAPE '\\' OR brand_id ILIKE ? ESCAPE '\\' OR asset_type_id ILIKE ? ESCAPE '\\')";

    @Mock private JdbcTemplate jdbcTemplate;
    @Mock private DocumentRowMapper documentRowMapper;
    @Mock private IdgenUtil idgenUtil;
    @Mock private AssetRepository assetRepository;
    @Mock private ResponseInfoFactory responseInfoFactory;
    @Mock private FacilityUtil facilityUtil;

    private AssetService assetService;

    @BeforeEach
    void setUp() {
        assetService = new AssetService(jdbcTemplate, new AssetRowMapper(), documentRowMapper, idgenUtil,
                assetRepository, responseInfoFactory, facilityUtil);
    }

    @SuppressWarnings("unchecked")
    private Captured runSearch(Asset criteria) {
        when(jdbcTemplate.query(anyString(), any(Object[].class), any(RowMapper.class)))
                .thenReturn(Collections.emptyList());
        assetService.searchAssets(criteria, 10, 0);
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object[]> params = ArgumentCaptor.forClass(Object[].class);
        verify(jdbcTemplate).query(sql.capture(), params.capture(), any(RowMapper.class));
        return new Captured(sql.getValue(), Arrays.asList(params.getValue()));
    }

    private Captured runCount(Asset criteria) {
        when(jdbcTemplate.queryForObject(anyString(), any(Object[].class), eq(Integer.class))).thenReturn(0);
        assetService.countAssets(criteria);
        ArgumentCaptor<String> sql = ArgumentCaptor.forClass(String.class);
        ArgumentCaptor<Object[]> params = ArgumentCaptor.forClass(Object[].class);
        verify(jdbcTemplate).queryForObject(sql.capture(), params.capture(), eq(Integer.class));
        return new Captured(sql.getValue(), Arrays.asList(params.getValue()));
    }

    private record Captured(String sql, List<Object> params) {
    }

    @Test
    void search_withoutSearchText_queryUnchanged() {
        Captured c = runSearch(Asset.builder().tenantId("od").facilityID("F1").build());

        assertEquals("SELECT * FROM asset WHERE 1=1 AND tenant_id = ? AND facility_id = ?"
                + " ORDER BY created_time DESC LIMIT ? OFFSET ?", c.sql());
        assertEquals(List.of("od", "F1", 10, 0), c.params());
    }

    @Test
    void search_withBlankSearchText_queryUnchanged() {
        Captured c = runSearch(Asset.builder().tenantId("od").searchText("   ").build());

        assertFalse(c.sql().contains("ILIKE"));
        assertEquals(List.of("od", 10, 0), c.params());
    }

    @Test
    void search_withSearchText_addsOrGroupAndTrimmedParams() {
        Captured c = runSearch(Asset.builder().tenantId("od").brandID("B1").searchText("  inv ").build());

        assertEquals("SELECT * FROM asset WHERE 1=1 AND tenant_id = ? AND brand_id = ?" + SEARCH_CLAUSE
                + " ORDER BY created_time DESC LIMIT ? OFFSET ?", c.sql());
        assertEquals(List.of("od", "B1", "%inv%", "%inv%", "%inv%", "%inv%", "%inv%", 10, 0), c.params());
    }

    @Test
    void search_escapesLikeWildcards() {
        Captured c = runSearch(Asset.builder().tenantId("od").searchText("a\\b%c_d").build());

        assertTrue(c.sql().contains(SEARCH_CLAUSE));
        assertEquals("%a\\\\b\\%c\\_d%", c.params().get(1));
        assertFalse(c.sql().contains("a\\b"), "user text must never be concatenated into SQL");
    }

    @Test
    void count_withSearchText_appliesSameClause() {
        Captured c = runCount(Asset.builder().tenantId("od").searchText("SN1").build());

        assertEquals("SELECT COUNT(*) FROM asset WHERE 1=1 AND tenant_id = ?" + SEARCH_CLAUSE, c.sql());
        assertEquals(List.of("od", "%SN1%", "%SN1%", "%SN1%", "%SN1%", "%SN1%"), c.params());
    }

    @Test
    void count_withoutSearchText_queryUnchanged() {
        Captured c = runCount(Asset.builder().tenantId("od").build());

        assertEquals("SELECT COUNT(*) FROM asset WHERE 1=1 AND tenant_id = ?", c.sql());
        assertEquals(List.of("od"), c.params());
    }

    @Test
    void escapeLike_escapesBackslashFirstThenWildcards() {
        assertEquals("100\\%\\_x\\\\", AssetService.escapeLike("100%_x\\"));
    }
}
