package org.egov.asset.service;

import org.egov.asset.mapper.AssetRowMapper;
import org.egov.asset.mapper.DocumentRowMapper;
import org.egov.asset.repository.AssetRepository;
import org.egov.asset.util.FacilityUtil;
import org.egov.asset.util.IdgenUtil;
import org.egov.asset.util.ResponseInfoFactory;
import org.egov.asset.web.models.Asset;
import org.egov.asset.web.models.AssetCreate;
import org.egov.asset.web.models.AssetCreateRequest;
import org.egov.asset.web.models.Document;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.jdbc.core.JdbcTemplate;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AssetServiceCreateDocumentsTest {

    private static final String TENANT_ID = "in";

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
        when(idgenUtil.getIdList(any(), eq(TENANT_ID), eq("assetId"), anyString(), eq(1)))
                .thenReturn(List.of("ASSET-1"));
    }

    private AssetCreateRequest request(List<Document> documents) {
        Asset asset = Asset.builder()
                .tenantId(TENANT_ID)
                .facilityID("FAC/2025/2175")
                .assetTypeID("PANEL")
                .documents(documents)
                .build();
        RequestInfo requestInfo = RequestInfo.builder().userInfo(User.builder().userName("admin").build()).build();
        return AssetCreateRequest.builder()
                .requestInfo(requestInfo)
                .assetDetail(AssetCreate.builder().asset(asset).build())
                .build();
    }

    @Test
    void createWithNullDocumentsSkipsDocumentIdgenAndPersists() {
        AssetCreateRequest request = request(null);

        assetService.createAsset(request);

        verify(idgenUtil, never()).getIdList(any(), anyString(), eq("documentId"), anyString(), anyInt());
        Asset persisted = request.getAssetDetail().getAsset();
        assertEquals("ASSET-1", persisted.getAssetId());
        assertNotNull(persisted.getDocuments());
        assertTrue(persisted.getDocuments().isEmpty());
        verify(assetRepository).pushCreateAsset(persisted);
    }

    @Test
    void createWithEmptyDocumentsSkipsDocumentIdgenAndPersists() {
        AssetCreateRequest request = request(new ArrayList<>());

        assetService.createAsset(request);

        verify(idgenUtil, never()).getIdList(any(), anyString(), eq("documentId"), anyString(), anyInt());
        verify(assetRepository).pushCreateAsset(request.getAssetDetail().getAsset());
    }

    @Test
    void createWithDocumentsStillAssignsGeneratedIds() {
        List<Document> documents = new ArrayList<>(List.of(new Document(), new Document()));
        when(idgenUtil.getIdList(any(), eq(TENANT_ID), eq("documentId"), anyString(), eq(2)))
                .thenReturn(List.of("DOCUMENT-1", "DOCUMENT-2"));
        AssetCreateRequest request = request(documents);

        assetService.createAsset(request);

        assertEquals("DOCUMENT-1", documents.get(0).getId());
        assertEquals("DOCUMENT-2", documents.get(1).getId());
        verify(assetRepository).pushCreateAsset(request.getAssetDetail().getAsset());
    }
}
