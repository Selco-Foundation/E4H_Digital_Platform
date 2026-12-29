package org.egov.activity.repository;

import org.egov.activity.repository.querybuilder.ReportVersionQueryBuilder;
import org.egov.activity.repository.rowmapper.ReportVersionRowMapper;
import org.egov.activity.web.models.reportversion.ActivityFacilityReportVersion;
import org.egov.activity.web.models.reportversion.ReportDocument;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.jdbc.core.JdbcTemplate;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ReportVersionRepositoryTest {

    private final JdbcTemplate jdbcTemplate = mock(JdbcTemplate.class);
    private final ReportVersionRowMapper rowMapper = new ReportVersionRowMapper();
    private final ReportVersionRepository repository =
            new ReportVersionRepository(jdbcTemplate, new ReportVersionQueryBuilder(), rowMapper);

    @Test
    @DisplayName("should list versions in order without reading their content")
    void listQuery() {
        repository.findVersions("in", "af1");

        ArgumentCaptor<String> query = ArgumentCaptor.forClass(String.class);
        verify(jdbcTemplate).query(query.capture(), eq(rowMapper), eq("in"), eq("af1"));
        assertTrue(query.getValue().contains("NULL AS arv_reportData"));
        assertTrue(query.getValue().endsWith("ORDER BY arv.version"));
    }

    @Test
    @DisplayName("should bind one placeholder per requested version")
    void contentQuery() {
        repository.findVersionsWithContent("in", "af1", List.of(1, 3));

        ArgumentCaptor<String> query = ArgumentCaptor.forClass(String.class);
        verify(jdbcTemplate).query(query.capture(), eq(rowMapper), eq("in"), eq("af1"), eq(1), eq(3));
        assertTrue(query.getValue().contains("arv.version IN (?,?)"));
    }

    @Test
    @DisplayName("should read the JSON columns, and accept them missing")
    void mapsRow() throws SQLException {
        ResultSet row = mock(ResultSet.class);
        when(row.getInt("arv_version")).thenReturn(2);
        assertNull(rowMapper.mapRow(row, 0).getReportData());

        when(row.getString("arv_reportData")).thenReturn(
                "{\"bom\": {\"make\": \"A\"}, \"assets\": [{\"assetId\": \"a1\"}], \"additionalDetails\": null}");
        when(row.getString("arv_documents")).thenReturn("[{\"documentType\": \"T\", \"fileStoreId\": \"fs\"}]");
        ActivityFacilityReportVersion version = rowMapper.mapRow(row, 0);

        assertEquals(2, version.getVersion());
        assertEquals(Map.of("make", "A"), version.getReportData().getBom());
        assertEquals("a1", version.getReportData().getAssets().get(0).get("assetId"));
        assertEquals(List.of(new ReportDocument("T", "fs")), version.getDocuments());
    }
}
