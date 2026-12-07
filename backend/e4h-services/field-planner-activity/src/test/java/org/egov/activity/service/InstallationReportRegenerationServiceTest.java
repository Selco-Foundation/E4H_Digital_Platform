package org.egov.activity.service;

import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.ActivityFacilitySearchRequest;
import org.egov.activity.web.models.Document;
import org.egov.activity.web.models.Facility;
import org.egov.activity.web.models.InstallationReportRegenerateRequest;
import org.egov.activity.web.models.InstallationReportRegenerateResponse;
import org.egov.activity.web.models.InstallationReportRegenerateResult;
import org.egov.activity.web.models.ProcessInstance;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.isNull;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Backfill of the installation report PDFs: which workflow documents feed the regeneration, and
 * what SQL the DB administrator is handed.
 */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class InstallationReportRegenerationServiceTest {

    private static final String FACILITY_ID = "cedf0d46-3b54-4657-9baa-f3c9f9c1111f";
    private static final String DOCUMENT_UID = "BOM-" + FACILITY_ID + "-1793781603221";
    private static final String OLD_FILESTORE_ID = "556e8124-cf00-49ba-8c5e-f2577cce6ebd";
    private static final String NEW_FILESTORE_ID = "11111111-2222-3333-4444-555555555555";
    private static final String OPERATOR_UUID = "12a7ec91-9e6b-463f-8054-b51981627883";

    @Mock
    private ActivityService activityService;
    @Mock
    private FacilityWorkflowService facilityWorkflowService;
    @Mock
    private BomPdfService bomPdfService;
    @Mock
    private ActivityConfiguration activityConfiguration;

    @InjectMocks
    private InstallationReportRegenerationService service;

    @BeforeEach
    void setUp() {
        when(activityConfiguration.getInstallationReportRegenerateEnabled()).thenReturn(true);
        when(activityConfiguration.getInstallationReportRegenerateMaxBatchSize()).thenReturn(25);
        when(activityConfiguration.getTenantId()).thenReturn("in");
        when(activityConfiguration.getMaxLimit()).thenReturn(200);
        when(activityConfiguration.getDefaultOffset()).thenReturn(0);

        when(activityService.searchActivityFacility(any(ActivityFacilitySearchRequest.class), anyInt(), anyInt(),
                anyString(), anyBoolean(), isNull(), anyBoolean())).thenReturn(List.of(activityFacility()));
        when(facilityWorkflowService.getProcessInstanceById(anyString(), anyString(), any(RequestInfo.class), anyInt()))
                .thenReturn(List.of(otherSubmission(), reportSubmission()));
        when(bomPdfService.generateInstallationReportPdf(any(RequestInfo.class), any(ActivityFacility.class), any()))
                .thenReturn(NEW_FILESTORE_ID);
    }

    private static ActivityFacility activityFacility() {
        Map<String, Object> additionalDetails = new HashMap<>();
        additionalDetails.put("systemType", "AC_OFF_GRID");
        return ActivityFacility.builder()
                .id(FACILITY_ID)
                .tenantId("in")
                .additionalDetails(additionalDetails)
                .facility(Facility.builder().facilityName("Lungmuat II").build())
                .build();
    }

    /** The transition that produced the report under test. */
    private static ProcessInstance reportSubmission() {
        return ProcessInstance.builder()
                .id("6646e2cb-11be-48e4-9354-d67545205988")
                .action("SUBMIT_REPORT_B")
                .documents(List.of(
                        Document.builder().documentType("INSTALLATION_IMAGE-3").fileStoreId("img-3")
                                .documentUid("IMG-3").build(),
                        Document.builder().documentType("WARRANTY_CARD").fileStoreId("warranty")
                                .documentUid("WARRANTY").build(),
                        Document.builder().documentType("INSTALLATION_REPORT_BOM").fileStoreId(OLD_FILESTORE_ID)
                                .documentUid(DOCUMENT_UID).build()))
                .build();
    }

    /** An earlier submission of the same facility, whose images must not leak into the new report. */
    private static ProcessInstance otherSubmission() {
        return ProcessInstance.builder()
                .id("00000000-0000-0000-0000-000000000001")
                .action("SUBMIT_REPORT_A")
                .documents(List.of(
                        Document.builder().documentType("INSTALLATION_IMAGE-1").fileStoreId("stale-img-1")
                                .documentUid("IMG-1-STALE").build(),
                        Document.builder().documentType("INSTALLATION_REPORT_BOM").fileStoreId("stale-report")
                                .documentUid("BOM-" + FACILITY_ID + "-1700000000000").build()))
                .build();
    }

    private static InstallationReportRegenerateRequest request(Boolean dryRun, String... documentUids) {
        RequestInfo requestInfo = RequestInfo.builder()
                .userInfo(User.builder().uuid(OPERATOR_UUID).build())
                .build();
        return InstallationReportRegenerateRequest.builder()
                .requestInfo(requestInfo)
                .documentUids(List.of(documentUids))
                .dryRun(dryRun)
                .build();
    }

    @Test
    @DisplayName("should regenerate the report and report the old and new fileStoreIds")
    void regeneratesTheReport() {
        InstallationReportRegenerateResponse response = service.regenerate(request(Boolean.FALSE, DOCUMENT_UID));

        assertEquals(1, response.getTotalCount());
        assertEquals(1, response.getRegeneratedCount());
        assertEquals(0, response.getFailedCount());

        InstallationReportRegenerateResult result = response.getResults().get(0);
        assertEquals(InstallationReportRegenerateResult.Status.REGENERATED, result.getStatus());
        assertEquals(FACILITY_ID, result.getActivityFacilityId());
        assertEquals("Lungmuat II", result.getFacilityName());
        assertEquals("AC_OFF_GRID", result.getSystemType());
        assertEquals("6646e2cb-11be-48e4-9354-d67545205988", result.getProcessInstanceId());
        assertEquals(OLD_FILESTORE_ID, result.getOldFileStoreId());
        assertEquals(NEW_FILESTORE_ID, result.getNewFileStoreId());
    }

    @Test
    @DisplayName("should feed the PDF only the documents of the transition that produced it, minus the report itself")
    void passesOnlyThatTransitionsInputDocuments() {
        service.regenerate(request(Boolean.TRUE, DOCUMENT_UID));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<Document>> documents = ArgumentCaptor.forClass(List.class);
        verify(bomPdfService).generateInstallationReportPdf(any(RequestInfo.class), any(ActivityFacility.class),
                documents.capture());

        List<String> documentTypes = documents.getValue().stream().map(Document::getDocumentType).toList();
        assertEquals(List.of("INSTALLATION_IMAGE-3", "WARRANTY_CARD"), documentTypes);
    }

    @Test
    @DisplayName("should generate the PDF but no SQL on a dry run")
    void dryRunReturnsNoSql() {
        InstallationReportRegenerateResponse response = service.regenerate(request(Boolean.TRUE, DOCUMENT_UID));

        assertTrue(response.getDryRun());
        assertNull(response.getSqlScript());
        assertNull(response.getResults().get(0).getUpdateStatement());
        verify(bomPdfService, times(1)).generateInstallationReportPdf(any(), any(), any());
    }

    @Test
    @DisplayName("should default to a dry run when dryRun is not sent")
    void defaultsToDryRun() {
        InstallationReportRegenerateResponse response = service.regenerate(request(null, DOCUMENT_UID));

        assertTrue(response.getDryRun());
        assertNull(response.getSqlScript());
    }

    @Test
    @DisplayName("should build a snapshot, a per-row update, a verification and a rollback")
    void buildsTheSqlScript() {
        InstallationReportRegenerateResponse response = service.regenerate(request(Boolean.FALSE, DOCUMENT_UID));

        String sql = response.getSqlScript();
        assertNotNull(sql);
        assertTrue(sql.contains("CREATE TABLE eg_wf_document_v2_bom_backup_"), sql);
        assertTrue(sql.contains("UPDATE eg_wf_document_v2"), sql);
        assertTrue(sql.contains("SET filestoreid = '" + NEW_FILESTORE_ID + "'"), sql);
        assertTrue(sql.contains("lastmodifiedby = '" + OPERATOR_UUID + "'"), sql);
        assertTrue(sql.contains("WHERE documentuid = '" + DOCUMENT_UID + "'"), sql);
        assertTrue(sql.contains("SELECT documentuid, filestoreid, lastmodifiedtime"), sql);
        assertTrue(sql.contains("-- 4. ROLLBACK"), sql);
        assertNotNull(response.getResults().get(0).getUpdateStatement());
    }

    @Test
    @DisplayName("should keep a failed document out of the SQL and still process the rest")
    void oneFailureDoesNotStopTheBatch() {
        String unknownUid = "BOM-11111111-1111-1111-1111-111111111111-1700000000000";
        InstallationReportRegenerateResponse response = service.regenerate(
                request(Boolean.FALSE, unknownUid, DOCUMENT_UID));

        assertEquals(2, response.getTotalCount());
        assertEquals(1, response.getRegeneratedCount());
        assertEquals(1, response.getFailedCount());

        InstallationReportRegenerateResult failed = response.getResults().get(0);
        assertEquals(InstallationReportRegenerateResult.Status.FAILED, failed.getStatus());
        assertNotNull(failed.getError());
        assertFalse(response.getSqlScript().contains(unknownUid), response.getSqlScript());
        assertTrue(response.getSqlScript().contains(DOCUMENT_UID), response.getSqlScript());
    }

    @Test
    @DisplayName("should read each facility and its workflow history once, however many of its documents are listed")
    void readsEachFacilityOnce() {
        String secondUid = "BOM-" + FACILITY_ID + "-1700000000000";
        service.regenerate(request(Boolean.TRUE, DOCUMENT_UID, secondUid));

        verify(activityService, times(1)).searchActivityFacility(any(ActivityFacilitySearchRequest.class), anyInt(),
                anyInt(), anyString(), anyBoolean(), isNull(), anyBoolean());
        verify(facilityWorkflowService, times(1)).getProcessInstanceById(anyString(), anyString(),
                any(RequestInfo.class), anyInt());
    }

    @Test
    @DisplayName("should reject a documentUid that is not shaped BOM-<activityFacilityId>-<epochMillis>")
    void rejectsMalformedDocumentUid() {
        InstallationReportRegenerateResponse response = service.regenerate(request(Boolean.TRUE, "not-a-bom-uid"));

        assertEquals(1, response.getFailedCount());
        assertTrue(response.getResults().get(0).getError().contains("BOM-<activityFacilityId>-<epochMillis>"));
        verify(bomPdfService, never()).generateInstallationReportPdf(any(), any(), any());
    }

    @Test
    @DisplayName("should refuse a documentUid holding characters that cannot go into a SQL literal")
    void rejectsUnsafeDocumentUid() {
        InstallationReportRegenerateResponse response = service.regenerate(
                request(Boolean.TRUE, "BOM-" + FACILITY_ID + "'; DROP TABLE eg_wf_document_v2; --1"));

        assertEquals(1, response.getFailedCount());
        assertTrue(response.getResults().get(0).getError().contains("not allowed in a generated SQL literal"));
        verify(bomPdfService, never()).generateInstallationReportPdf(any(), any(), any());
    }

    @Test
    @DisplayName("should refuse to run while the backfill flag is off")
    void refusesWhenDisabled() {
        when(activityConfiguration.getInstallationReportRegenerateEnabled()).thenReturn(false);

        CustomException exception = assertThrows(CustomException.class,
                () -> service.regenerate(request(Boolean.TRUE, DOCUMENT_UID)));
        assertEquals("INSTALLATION_REPORT_REGENERATE_DISABLED", exception.getCode());
    }

    @Test
    @DisplayName("should refuse a batch larger than the configured maximum")
    void refusesOversizedBatch() {
        when(activityConfiguration.getInstallationReportRegenerateMaxBatchSize()).thenReturn(1);

        CustomException exception = assertThrows(CustomException.class,
                () -> service.regenerate(request(Boolean.TRUE, DOCUMENT_UID, "BOM-" + FACILITY_ID + "-1700000000000")));
        assertEquals("DOCUMENT_UIDS_BATCH_TOO_LARGE", exception.getCode());
    }

    @Test
    @DisplayName("should refuse a request without the uuid written to lastmodifiedby")
    void refusesWithoutOperatorUuid() {
        InstallationReportRegenerateRequest request = InstallationReportRegenerateRequest.builder()
                .requestInfo(RequestInfo.builder().build())
                .documentUids(List.of(DOCUMENT_UID))
                .dryRun(Boolean.TRUE)
                .build();

        CustomException exception = assertThrows(CustomException.class, () -> service.regenerate(request));
        assertEquals("USER_INFO_REQUIRED", exception.getCode());
    }

    @Test
    @DisplayName("should deduplicate repeated documentUids")
    void deduplicatesDocumentUids() {
        InstallationReportRegenerateResponse response = service.regenerate(
                request(Boolean.TRUE, DOCUMENT_UID, DOCUMENT_UID));

        assertEquals(1, response.getTotalCount());
        verify(bomPdfService, times(1)).generateInstallationReportPdf(any(), any(), any());
    }
}
