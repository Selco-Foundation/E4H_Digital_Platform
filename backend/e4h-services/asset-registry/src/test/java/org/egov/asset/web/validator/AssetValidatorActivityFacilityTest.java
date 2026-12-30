package org.egov.asset.web.validator;

import org.egov.asset.service.AssetService;
import org.egov.asset.util.ErrorConstants;
import org.egov.asset.util.FacilityUtil;
import org.egov.asset.util.MdmsUtil;
import org.egov.asset.web.models.Asset;
import org.egov.asset.web.models.AssetCreate;
import org.egov.asset.web.models.AssetCreateRequest;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AssetValidatorActivityFacilityTest {

    private static final String TENANT_ID = "in";
    private static final String FACILITY_ID = "FAC/2025/2175";

    @Mock private MdmsUtil mdmsUtil;
    @Mock private FacilityUtil facilityUtil;
    @Mock private AssetService assetService;

    private AssetValidator validator;

    @BeforeEach
    void setUp() {
        validator = new AssetValidator(mdmsUtil, facilityUtil, assetService);
        lenient().when(facilityUtil.searchFacility(TENANT_ID, FACILITY_ID)).thenReturn(List.of(new Object()));
        lenient().when(facilityUtil.getActivityFacilityById(any(), anyString(), anyString()))
                .thenReturn(Collections.singletonList(null));
    }

    private static Map<String, Object> master(String masterName, Map<String, Object> entry) {
        Map<String, Object> wrapper = new LinkedHashMap<>();
        wrapper.put(masterName, List.of(new LinkedHashMap<>(entry)));
        return wrapper;
    }

    /* MDMS data under which a 550 Wp Luminous panel on an AC off-grid system is valid. */
    private static Map<String, Object> mdmsData() {
        Map<String, Object> mdms = new HashMap<>();
        mdms.put("AssetTypeSchema", List.of(master("AssetType", Map.of("code", "PANEL"))));
        mdms.put("BrandSchema", List.of(master("Brand", Map.of("code", "LUMINOUS", "asset_type_code", "PANEL"))));
        mdms.put("WarrantyDurationSchema", List.of(master("WarrantyDuration", Map.of("duration", "P10Y", "asset_type_code", "PANEL"))));
        mdms.put("SystemSchema", List.of(master("System", Map.of("code", "AC_OFF_GRID"))));
        return mdms;
    }

    private static AssetCreateRequest request(String activityFacilityId, Map<String, Object> additionalDetails) {
        Asset asset = Asset.builder()
                .tenantId(TENANT_ID)
                .facilityID(FACILITY_ID)
                .activityFacilityID(activityFacilityId)
                .system("AC_OFF_GRID")
                .assetTypeID("PANEL")
                .brandID("LUMINOUS")
                .serialNumber("M80JJYR1038335")
                .warrantyDuration(10)
                .assetDetails(Map.of("panelCapacity", "550", "totalCapacity", 1.1, "totalCapacityUnit", "kWp"))
                .additionalDetails(additionalDetails)
                .build();
        return AssetCreateRequest.builder()
                .requestInfo(new RequestInfo())
                .assetDetail(AssetCreate.builder().asset(asset).build())
                .build();
    }

    private static Map<String, Object> legacy() {
        return Map.of("source", "LEGACY_INGESTION");
    }

    @Test
    void legacyAssetWithoutActivityFacilityIdPasses() {
        when(mdmsUtil.getMDMSData(any(), anyString())).thenReturn(mdmsData());

        assertDoesNotThrow(() -> validator.validateCreateAsset(request(null, legacy())));
        verify(facilityUtil, never()).getActivityFacilityById(any(), anyString(), anyString());
    }

    @Test
    void nonLegacyAssetWithoutActivityFacilityIdIsRejected() {
        when(mdmsUtil.getMDMSData(any(), anyString())).thenReturn(mdmsData());

        CustomException e = assertThrows(CustomException.class,
                () -> validator.validateCreateAsset(request(null, null)));
        assertTrue(e.getErrors().containsKey(ErrorConstants.ASSET_ACTIVITY_FACILITY_ID_REQUIRED_CODE));
    }

    @Test
    void nonLegacyAssetWithoutActivityFacilityIdIsRejectedEvenWithoutMdmsData() {
        when(mdmsUtil.getMDMSData(any(), anyString())).thenReturn(Collections.emptyMap());

        CustomException e = assertThrows(CustomException.class,
                () -> validator.validateCreateAsset(request(null, Map.of("source", "APP"))));
        assertTrue(e.getErrors().containsKey(ErrorConstants.ASSET_ACTIVITY_FACILITY_ID_REQUIRED_CODE));
    }

    @Test
    void nonLegacyAssetWithActivityFacilityIdKeepsExistingCheck() {
        when(mdmsUtil.getMDMSData(any(), anyString())).thenReturn(mdmsData());

        assertDoesNotThrow(() -> validator.validateCreateAsset(request("AF-1", null)));
        verify(facilityUtil).getActivityFacilityById(any(), anyString(), anyString());
    }
}
