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
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.ResultSetExtractor;
import org.springframework.jdbc.core.RowCallbackHandler;
import org.springframework.jdbc.core.RowMapper;

import java.sql.ResultSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AssetServiceDuplicateRefreshTest {

    private static final String TENANT_ID = "in";
    private static final String FLAG = "isPotentialDuplicate";
    private static final String NAMES = "duplicateFacilityName";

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
        when(jdbcTemplate.query(anyString(), any(Object[].class), any(ResultSetExtractor.class)))
                .thenReturn(new HashMap<>());
    }

    private record Holder(String brand, String facility, int count) {
    }

    private Asset asset(String id, boolean flagged) {
        Map<String, Object> details = new HashMap<>(Map.of("batteryCapacity", 150, FLAG, flagged));
        if (flagged) {
            details.put(NAMES, List.of("HF1 name"));
        }
        return Asset.builder().assetId(id).tenantId(TENANT_ID).facilityID("HF2").assetTypeID("BATTERY")
                .brandID("EXIDE").serialNumber("1234").assetDetails(details).build();
    }

    private List<Asset> search(Asset... stored) {
        when(jdbcTemplate.query(anyString(), any(Object[].class), any(RowMapper.class))).thenReturn(List.of(stored));
        return assetService.fetchAssetsWithDocuments(Asset.builder().tenantId(TENANT_ID).build(), 10, 0);
    }

    private void holders(Holder... holders) {
        doAnswer(invocation -> {
            RowCallbackHandler handler = invocation.getArgument(1);
            for (Holder holder : holders) {
                ResultSet rs = mock(ResultSet.class);
                when(rs.getString("brand_id")).thenReturn(holder.brand());
                when(rs.getString("serial_number")).thenReturn("1234");
                when(rs.getString("facility_id")).thenReturn(holder.facility());
                when(rs.getString("tenant_id")).thenReturn(TENANT_ID);
                when(rs.getInt("asset_count")).thenReturn(holder.count());
                handler.processRow(rs);
            }
            return null;
        }).when(jdbcTemplate).query(anyString(), any(RowCallbackHandler.class), any(Object[].class));
    }

    @Test
    void clearsFlagOnceTheOtherFacilityCorrectedItsSerialNumber() {
        holders(new Holder("EXIDE", "HF2", 1));

        Map<String, Object> details = search(asset("A2", true)).get(0).getAssetDetails();

        assertEquals(false, details.get(FLAG));
        assertFalse(details.containsKey(NAMES));
        assertEquals(150, details.get("batteryCapacity"));
    }

    @Test
    void keepsFlagAndNamesOnlyTheFacilitiesStillClashing() {
        holders(new Holder("EXIDE", "HF2", 1), new Holder("EXIDE", "HF3", 1));
        when(facilityUtil.getFacilityName(TENANT_ID, "HF3")).thenReturn("HF3 name");

        List<Asset> result = search(asset("A2", true));

        assertEquals(true, result.get(0).getAssetDetails().get(FLAG));
        assertEquals(List.of("HF3 name"), result.get(0).getAssetDetails().get(NAMES));
    }

    @Test
    void keepsFlagWhenTheSameFacilityHoldsTheSerialNumberTwice() {
        holders(new Holder("EXIDE", "HF2", 2));
        when(facilityUtil.getFacilityName(TENANT_ID, "HF2")).thenReturn("HF2 name");

        List<Asset> result = search(asset("A2", true), asset("A3", true));

        result.forEach(asset -> {
            assertEquals(true, asset.getAssetDetails().get(FLAG));
            assertEquals(List.of("HF2 name"), asset.getAssetDetails().get(NAMES));
        });
        verify(facilityUtil, times(1)).getFacilityName(TENANT_ID, "HF2");
    }

    @Test
    void ignoresTheSameSerialNumberOfAnotherBrand() {
        holders(new Holder("EXIDE", "HF2", 1), new Holder("LUMINOUS", "HF1", 1));

        assertEquals(false, search(asset("A2", true)).get(0).getAssetDetails().get(FLAG));
    }

    @Test
    void keepsStoredNamesWhenFacilityServiceCannotResolveThem() {
        holders(new Holder("EXIDE", "HF1", 1), new Holder("EXIDE", "HF2", 1));

        Map<String, Object> details = search(asset("A2", true)).get(0).getAssetDetails();

        assertEquals(true, details.get(FLAG));
        assertEquals(List.of("HF1 name"), details.get(NAMES));
    }

    @Test
    void returnsStoredFlagWhenTheLookupFails() {
        doThrow(new DataAccessResourceFailureException("down"))
                .when(jdbcTemplate).query(anyString(), any(RowCallbackHandler.class), any(Object[].class));

        assertEquals(true, search(asset("A2", true)).get(0).getAssetDetails().get(FLAG));
    }

    @Test
    void doesNotQueryWhenNothingIsFlagged() {
        assertEquals(false, search(asset("A2", false)).get(0).getAssetDetails().get(FLAG));

        verify(jdbcTemplate, never()).query(anyString(), any(RowCallbackHandler.class), any(Object[].class));
    }
}
