package org.egov.activity.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.ReportVersionRepository;
import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.Asset;
import org.egov.activity.web.models.BillOfMaterial;
import org.egov.activity.web.models.Document;
import org.egov.activity.web.models.ProcessInstance;
import org.egov.activity.web.models.reportversion.ActivityFacilityReportVersion;
import org.egov.activity.web.models.reportversion.ReportData;
import org.egov.activity.web.models.reportversion.ReportDocument;
import org.egov.activity.web.models.reportversion.ReportVersionCriteria;
import org.egov.activity.web.models.reportversion.ReportVersionDiff;
import org.egov.activity.web.models.reportversion.ReportVersionDiff.FieldChange;
import org.egov.activity.web.models.reportversion.ReportVersionPersistRequest;
import org.egov.activity.web.models.reportversion.ReportVersionSummary;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.common.producer.Producer;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class ReportVersionServiceTest {

    private static final String TOPIC = "save-activity-facility-report-version-topic";

    @Mock private ReportVersionRepository repository;
    @Mock private Producer producer;

    private ReportVersionService service;

    @BeforeEach
    void setUp() {
        ActivityConfiguration configuration = new ActivityConfiguration();
        configuration.setCreateReportVersionTopic(TOPIC);
        service = new ReportVersionService(repository, new ReportDiffService(), producer, configuration, new ObjectMapper());
    }

    /** Stores versions whose bom is {"make": "make-<version>"}. */
    private void storedVersions(Integer... versions) {
        when(repository.findVersions("in", "af1")).thenReturn(Arrays.stream(versions)
                .map(version -> ActivityFacilityReportVersion.builder().version(version).action("SUBMIT_REPORT_B")
                        .submittedBy("u" + version).submittedAt(100L * version).build()).toList());
        when(repository.findVersionsWithContent(eq("in"), eq("af1"), anyCollection())).thenAnswer(call -> {
            Collection<Integer> requested = call.getArgument(2);
            return Arrays.stream(versions).filter(requested::contains)
                    .map(version -> ActivityFacilityReportVersion.builder().version(version)
                            .reportData(ReportData.builder().bom(Map.of("make", "make-" + version)).build()).build())
                    .toList();
        });
    }

    private ReportVersionDiff diff(Integer from, Integer to) {
        return service.diff(ReportVersionCriteria.builder().tenantId("in").activityFacilityId("af1")
                .fromVersion(from).toVersion(to).build());
    }

    private static void assertCompared(ReportVersionDiff diff, int from, int to) {
        assertEquals(from, diff.getFromVersion());
        assertEquals(to, diff.getToVersion());
        assertEquals(List.of(new FieldChange("make", "make-" + from, "make-" + to)), diff.getBom());
    }

    private static void assertNoChange(ReportVersionDiff diff) {
        assertTrue(diff.getBom().isEmpty() && diff.getAdditionalDetails().isEmpty()
                && diff.getAssets().isEmpty() && diff.getDocuments().isEmpty());
    }

    @Test
    @DisplayName("should compare the latest version with the first one, not the previous, by default")
    void defaultsToLatestAgainstFirst() {
        storedVersions(1, 2, 3, 4);

        assertCompared(diff(null, null), 1, 4);
    }

    @Test
    @DisplayName("should return an empty diff when there is a single version")
    void singleVersion() {
        storedVersions(1);

        ReportVersionDiff diff = diff(null, null);

        assertNoChange(diff);
        assertEquals(1, diff.getFromVersion());
        assertEquals(1, diff.getToVersion());
        verify(repository, never()).findVersionsWithContent(anyString(), anyString(), anyCollection());
    }

    @Test
    @DisplayName("should return an empty diff for a facility without any version")
    void noVersion() {
        storedVersions();

        ReportVersionDiff diff = diff(null, null);

        assertNoChange(diff);
        assertNull(diff.getFromVersion());
        assertNull(diff.getToVersion());
    }

    @Test
    @DisplayName("should compare the requested versions, in the requested direction")
    void explicitVersions() {
        storedVersions(1, 2, 3);

        assertCompared(diff(2, 3), 2, 3);
        assertCompared(diff(3, 1), 3, 1);
        assertNoChange(diff(2, 2));
    }

    @Test
    @DisplayName("should default only the bound that is missing")
    void oneExplicitBound() {
        storedVersions(1, 2, 3);

        assertCompared(diff(2, null), 2, 3);
        assertCompared(diff(null, 2), 1, 2);
    }

    @Test
    @DisplayName("should refuse a version that does not exist")
    void unknownVersion() {
        storedVersions(1);

        assertEquals("REPORT_VERSION_NOT_FOUND", assertThrows(CustomException.class, () -> diff(1, 2)).getCode());
    }

    @Test
    @DisplayName("should list the versions without their content")
    void search() {
        storedVersions(1, 2);

        assertEquals(List.of(new ReportVersionSummary(1, "SUBMIT_REPORT_B", "u1", 100L),
                        new ReportVersionSummary(2, "SUBMIT_REPORT_B", "u2", 200L)),
                service.search(ReportVersionCriteria.builder().tenantId("in").activityFacilityId("af1").build()));
    }

    private static RequestInfo requestInfo() {
        return RequestInfo.builder().userInfo(User.builder().uuid("supervisor").build()).build();
    }

    private ActivityFacilityReportVersion snapshot(Map<String, Object> bom, Map<String, Object> additionalDetails) {
        Asset asset = new Asset();
        asset.setAssetId("a1");
        asset.setAssetTypeID("PANEL");
        asset.setSerialNumber("X1");
        asset.setDocuments(List.of(org.egov.common.contract.models.Document.builder()
                .documentType("ASSET").fileStore("fs-asset").build()));
        List<Document> documents = new ArrayList<>(List.of(
                Document.builder().documentType("INSTALLATION_IMAGE-1").fileStoreId("fs-1").build(),
                Document.builder().documentType("INSTALLATION_IMAGE-2").build()));
        return service.buildSnapshot(requestInfo(),
                ActivityFacility.builder().id("af1").tenantId("in").additionalDetails(additionalDetails).build(),
                "submit_report_b",
                new InstallationReportPdf("fs-pdf", BillOfMaterial.builder().data(bom).build(), List.of(asset)),
                documents);
    }

    @Test
    @DisplayName("should copy the report so later changes to the source do not reach the snapshot")
    void buildsIndependentSnapshot() {
        Map<String, Object> nested = new HashMap<>(Map.of("count", 10));
        ActivityFacilityReportVersion snapshot = snapshot(Map.of("make", "A"), Map.of("panel", nested));
        nested.put("count", 99);

        assertEquals("af1", snapshot.getActivityFacilityId());
        assertEquals("in", snapshot.getTenantId());
        assertEquals("SUBMIT_REPORT_B", snapshot.getAction());
        assertEquals("supervisor", snapshot.getSubmittedBy());
        assertNull(snapshot.getVersion(), "assigned by the persister");
        assertEquals(Map.of("make", "A"), snapshot.getReportData().getBom());
        assertEquals(Map.of("panel", Map.of("count", 10)), snapshot.getReportData().getAdditionalDetails());
        Map<String, Object> asset = snapshot.getReportData().getAssets().get(0);
        assertEquals("a1", asset.get("assetId"));
        assertEquals("X1", asset.get("serialNumber"));
        assertEquals(List.of(new ReportDocument("ASSET", "fs-asset")), asset.get("documents"));
        assertFalse(asset.containsKey("warrantyStartDate"), "reset by the mobile app on every update");
        assertEquals(List.of(new ReportDocument("INSTALLATION_IMAGE-1", "fs-1")), snapshot.getDocuments());
    }

    @Test
    @DisplayName("should publish the snapshot with its process instance")
    void publishes() {
        ActivityFacilityReportVersion snapshot = snapshot(Map.of(), Map.of());

        service.publish(snapshot, ProcessInstance.builder().id("pi-1").build());

        assertEquals("pi-1", snapshot.getProcessInstanceId());
        verify(producer).push(TOPIC, new ReportVersionPersistRequest(List.of(snapshot)));
    }

    @Test
    @DisplayName("should never fail the submission when the history fails")
    void historyFailuresAreSwallowed() {
        assertNull(service.buildSnapshot(requestInfo(), new ActivityFacility(), "SUBMIT_REPORT_A", null, null));
        service.publish(null, new ProcessInstance());
        verifyNoInteractions(producer);

        doThrow(new IllegalStateException("kafka down")).when(producer).push(anyString(), any());
        ActivityFacilityReportVersion snapshot = snapshot(Map.of(), Map.of());
        assertDoesNotThrow(() -> service.publish(snapshot, new ProcessInstance()));
    }
}
