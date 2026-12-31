package org.egov.activity.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.ReportVersionRepository;
import org.egov.activity.web.models.ActivityFacility;
import org.egov.activity.web.models.Asset;
import org.egov.activity.web.models.Document;
import org.egov.activity.web.models.ProcessInstance;
import org.egov.activity.web.models.reportversion.ActivityFacilityReportVersion;
import org.egov.activity.web.models.reportversion.ReportData;
import org.egov.activity.web.models.reportversion.ReportDocument;
import org.egov.activity.web.models.reportversion.ReportVersionCriteria;
import org.egov.activity.web.models.reportversion.ReportVersionDiff;
import org.egov.activity.web.models.reportversion.ReportVersionPersistRequest;
import org.egov.activity.web.models.reportversion.ReportVersionSummary;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.producer.Producer;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * History of an activity facility's installation report: one version per submission, and the
 * differences between two of them.
 * <p>
 * The history is secondary to the submission itself: {@link #buildSnapshot} and {@link #publish}
 * log their failures and never throw.
 */
@Service
@Slf4j
public class ReportVersionService {

    private final ReportVersionRepository repository;
    private final ReportDiffService diffService;
    private final Producer producer;
    private final ActivityConfiguration configuration;
    private final ObjectMapper mapper;

    public ReportVersionService(ReportVersionRepository repository, ReportDiffService diffService, Producer producer,
                                ActivityConfiguration configuration, @Qualifier("objectMapper") ObjectMapper mapper) {
        this.repository = repository;
        this.diffService = diffService;
        this.producer = producer;
        this.configuration = configuration;
        this.mapper = mapper;
    }

    /**
     * Copies the report being submitted. Called before the workflow transition, from the data read
     * for the PDF; nothing is stored until {@link #publish}.
     *
     * @param documents the workflow's documents without the generated report PDF, which is new on
     *                  every submission and would always show up as a change
     * @return null when the snapshot could not be built
     */
    public ActivityFacilityReportVersion buildSnapshot(RequestInfo requestInfo, ActivityFacility activityFacility,
                                                       String action, InstallationReportPdf report,
                                                       List<Document> documents) {
        try {
            return ActivityFacilityReportVersion.builder()
                    .id(UUID.randomUUID().toString())
                    .tenantId(activityFacility.getTenantId())
                    .activityFacilityId(activityFacility.getId())
                    .action(action.toUpperCase(Locale.ROOT))
                    .submittedBy(requestInfo.getUserInfo().getUuid())
                    .submittedAt(System.currentTimeMillis())
                    .reportData(ReportData.builder()
                            .bom(copy(report.bom().getData()))
                            .assets(report.assets().stream()
                                    .filter(asset -> asset != null && asset.getAssetId() != null)
                                    .map(this::toAssetSnapshot)
                                    .toList())
                            .additionalDetails(copy(activityFacility.getAdditionalDetails()))
                            .build())
                    .documents(toReportDocuments(documents))
                    .build();
        } catch (Exception e) {
            log.error("REPORT_VERSION_SNAPSHOT_FAILED activityFacilityId={}: this submission will have no version",
                    activityFacility.getId(), e);
            return null;
        }
    }

    /** Stores a snapshot. Must only be called once the workflow transition has succeeded. */
    public void publish(ActivityFacilityReportVersion snapshot, ProcessInstance processInstance) {
        if (snapshot == null) {
            return;
        }
        try {
            snapshot.setProcessInstanceId(processInstance.getId());
            producer.push(configuration.getCreateReportVersionTopic(),
                    new ReportVersionPersistRequest(List.of(snapshot)));
        } catch (Exception e) {
            log.error("REPORT_VERSION_PUBLISH_FAILED activityFacilityId={}: this submission will have no version",
                    snapshot.getActivityFacilityId(), e);
        }
    }

    /** Every version of the facility's report, oldest first. */
    public List<ReportVersionSummary> search(ReportVersionCriteria criteria) {
        return repository.findVersions(criteria.getTenantId(), criteria.getActivityFacilityId()).stream()
                .map(version -> new ReportVersionSummary(version.getVersion(), version.getAction(),
                        version.getSubmittedBy(), version.getSubmittedAt()))
                .toList();
    }

    /**
     * An absent fromVersion means the first version and an absent toVersion the latest one, so with
     * neither the latest version is compared with the first. A single version, or none, gives an
     * empty diff.
     */
    public ReportVersionDiff diff(ReportVersionCriteria criteria) {
        String tenantId = criteria.getTenantId();
        String activityFacilityId = criteria.getActivityFacilityId();
        List<Integer> versions = repository.findVersions(tenantId, activityFacilityId).stream()
                .map(ActivityFacilityReportVersion::getVersion)
                .toList();

        Integer from = resolveVersion(criteria.getFromVersion(), versions, 0);
        Integer to = resolveVersion(criteria.getToVersion(), versions, versions.size() - 1);
        if (Objects.equals(from, to)) {
            return ReportVersionDiff.builder().fromVersion(from).toVersion(to).build();
        }

        List<ActivityFacilityReportVersion> contents =
                repository.findVersionsWithContent(tenantId, activityFacilityId, List.of(from, to));
        return diffService.diff(pick(contents, from), pick(contents, to));
    }

    private static Integer resolveVersion(Integer requested, List<Integer> versions, int defaultIndex) {
        if (requested == null) {
            return versions.isEmpty() ? null : versions.get(defaultIndex);
        }
        if (!versions.contains(requested)) {
            throw versionNotFound(requested);
        }
        return requested;
    }

    private static ActivityFacilityReportVersion pick(List<ActivityFacilityReportVersion> contents, Integer version) {
        return contents.stream()
                .filter(content -> version.equals(content.getVersion()))
                .findFirst()
                .orElseThrow(() -> versionNotFound(version));
    }

    private static CustomException versionNotFound(Integer version) {
        return new CustomException("REPORT_VERSION_NOT_FOUND",
                "Version " + version + " of the installation report does not exist for this activity facility");
    }

    /**
     * Warranty dates are left out on purpose: the mobile app sets them to the submission time on every
     * asset/_update, so they would show every asset as modified.
     */
    private Map<String, Object> toAssetSnapshot(Asset asset) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put(ReportDiffService.ASSET_ID_KEY, asset.getAssetId());
        snapshot.put(ReportDiffService.ASSET_TYPE_KEY, asset.getAssetTypeID());
        snapshot.put("serialNumber", asset.getSerialNumber());
        snapshot.put("modelNumber", asset.getModelNumber());
        snapshot.put("brandID", asset.getBrandID());
        snapshot.put("wfStatus", asset.getWfStatus());
        snapshot.put("isActive", asset.getIsActive());
        snapshot.put("warrantyDuration", asset.getWarrantyDuration());
        snapshot.put("assetDetails", copy(asset.getAssetDetails()));
        snapshot.put("documents", asset.getDocuments() == null ? List.of() : sorted(asset.getDocuments().stream()
                .filter(Objects::nonNull)
                .map(photo -> new ReportDocument(photo.getDocumentType(), photo.getFileStore()))));
        return snapshot;
    }

    private static List<ReportDocument> toReportDocuments(List<Document> documents) {
        return documents == null ? List.of() : sorted(documents.stream()
                .filter(Objects::nonNull)
                .map(document -> new ReportDocument(document.getDocumentType(), document.getFileStoreId())));
    }

    /** Sorted, because the diff compares an asset's documents by position and asset-registry does not order them. */
    private static List<ReportDocument> sorted(Stream<ReportDocument> documents) {
        return documents
                .filter(document -> document.documentType() != null && document.fileStoreId() != null)
                .sorted(Comparator.comparing(ReportDocument::documentType).thenComparing(ReportDocument::fileStoreId))
                .toList();
    }

    /** Deep copy, so that nothing done to the source after the snapshot can alter it. */
    private Map<String, Object> copy(Map<String, Object> source) {
        return source == null ? null : mapper.convertValue(source, new TypeReference<Map<String, Object>>() {});
    }
}
