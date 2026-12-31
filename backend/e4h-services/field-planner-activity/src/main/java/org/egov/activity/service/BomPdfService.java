package org.egov.activity.service;

import com.fasterxml.jackson.core.type.TypeReference;
import lombok.extern.slf4j.Slf4j;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.util.BomUomUtil;
import org.egov.activity.util.BoundaryLocalizationUtil;
import org.egov.activity.web.models.*;
import org.egov.common.contract.request.RequestInfo;
import org.egov.tracer.model.CustomException;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeFormatterBuilder;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.egov.activity.util.ActivityConstants.INSTALLATION_IMAGE_DOCUMENT_TYPE_PREFIX;

/**
 * Builds the BOM installation-report PDF data for an activity facility and generates+saves it via
 * pdf-service, returning the resulting fileStoreId. The pdf-service template ("key") is chosen by
 * {@link BomService#generateAndSaveBOMPdfToFilestore} itself, based on the systemType carried on
 * the request - this class is only responsible for resolving the BOM data and the systemType.
 */
@Service
@Slf4j
public class BomPdfService {

    private static final String SYSTEM_TYPE_KEY = "systemType";
    /**
     * Manufacturer invoice number: the key on activityFacility.additionalDetails (set by the
     * workflow update) and the variable the BOM report templates print in their header.
     */
    public static final String INVOICE_NUMBER_KEY = "invoiceNumber";
    private static final DateTimeFormatter PROJECT_DATE_FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd");

    /**
     * Time-of-day keys rendered as {@code hh:mm AM/PM}: "Time of recording" (one key per report
     * template: AC Off-grid/Hybrid, DC, AC On-grid) and the RMS "Time of installation".
     */
    private static final List<String> RECORDING_TIME_KEYS = List.of(
            "sfp_time", "dc_time_of_recording", "ongrid_time_of_recording", "rms_installation_time"
    );
    private static final DateTimeFormatter RECORDING_TIME_FORMATTER =
            DateTimeFormatter.ofPattern("hh:mm a", Locale.ENGLISH);
    /** Time-only inputs accepted for the recording times, tried in order (12h before 24h, case-insensitive AM/PM). */
    private static final List<DateTimeFormatter> RECORDING_TIME_PARSERS = Stream.of("h:mm[:ss] a", "h:mm[:ss]a", "H:mm[:ss]")
            .map(pattern -> new DateTimeFormatterBuilder().parseCaseInsensitive()
                    .appendPattern(pattern).toFormatter(Locale.ENGLISH))
            .toList();

    /**
     * Workflow actions that (re)submit the installation report - matches the literals
     * ActivityService.updateFacilityWorkflow branches on to trigger this PDF generation.
     */
    private static final String SUBMIT_REPORT_A_ACTION = "SUBMIT_REPORT_A";
    private static final String SUBMIT_REPORT_B_ACTION = "SUBMIT_REPORT_B";
    private static final String APPROVE_ACTION = "APPROVE";

    private static final String DOCUMENTS_KEY = "documents";
    /** additionalDetails key of the ICC template data the activity facility was scheduled with. */
    private static final String ICC_TEMPLATE_KEY = "bom";
    private static final String DOCUMENT_TYPE_KEY = "documentType";
    private static final String FILE_STORE_ID_KEY = "fileStoreId";

    /**
     * Non-image document types carried through to {@link BomService#generateAndSaveBOMPdfToFilestore},
     * which appends them as extra pages at the end of the generated report. Must stay spelled exactly
     * as BomService.APPENDABLE_DOCUMENT_TYPES, which matches on documentType with equals().
     */
    private static final List<String> APPENDABLE_DOCUMENT_TYPES = List.of(
            "ASSET_HANDOVER_DOCUMENT", "WARRANTY_CARD", "INSTALLATION_COMPLETION_CERTIFICATE"
    );

    /** Report label of each non-health facility_category; any other category (HEALTH, or none) is a health facility. */
    private static final Map<String, String> NON_HEALTH_CATEGORY_LABELS = Map.of(
            "ANGANWADI", "Anganwadi",
            "RAITHA_SAMPARKA_KENDRA", "Raitha Samparka Kendra"
    );
    private static final String SECTION_TITLE_SUFFIX = " Name & Address";
    private static final String HEALTH_FACILITY_SECTION_TITLE = "Health Facility" + SECTION_TITLE_SUFFIX;

    private static final String SR_NO_KEY = "srNo";
    private static final String SERIAL_NUMBER_KEY = "serialNumber";

    /**
     * assetTypeID (as stored by asset-registry) -> the bomData key its serial numbers render under.
     * Every key is always emitted, empty when the facility has no asset of that type, so the report
     * template never has to guard against a missing field.
     */
    private static final Map<String, String> SERIAL_NUMBER_KEY_BY_ASSET_TYPE = Map.of(
            "PANEL", "panel_serial_number",
            "BATTERY", "battery_serial_number",
            "INVERTER", "inverter_serial_number"
    );

    private final BomService bomService;
    private final BoundaryLocalizationUtil boundaryLocalizationUtil;
    private final ServiceRequestRepository serviceRequest;
    private final ActivityConfiguration activityConfiguration;
    private final FacilityWorkflowService facilityWorkflowService;

    public BomPdfService(BomService bomService, BoundaryLocalizationUtil boundaryLocalizationUtil,
                         ServiceRequestRepository serviceRequest, ActivityConfiguration activityConfiguration,
                         FacilityWorkflowService facilityWorkflowService) {
        this.bomService = bomService;
        this.boundaryLocalizationUtil = boundaryLocalizationUtil;
        this.serviceRequest = serviceRequest;
        this.activityConfiguration = activityConfiguration;
        this.facilityWorkflowService = facilityWorkflowService;
    }

    /** Same as {@link #generateInstallationReport}, for callers that only need the fileStoreId. */
    public String generateInstallationReportPdf(RequestInfo requestInfo, ActivityFacility activityFacility,
                                                List<Document> workflowDocuments) {
        return generateInstallationReport(requestInfo, activityFacility, workflowDocuments).fileStoreId();
    }

    /**
     * Generates the BOM installation-report PDF via pdf-service and returns the resulting
     * fileStoreId, along with the BOM and the assets read to build it.
     *
     * @param workflowDocuments documents carried on the incoming workflow. The installation images
     *                          among them are rendered inside the report and the appendable ones are
     *                          merged onto its end, both by
     *                          {@link BomService#generateAndSaveBOMPdfToFilestore}; may be null.
     */
    public InstallationReportPdf generateInstallationReport(RequestInfo requestInfo, ActivityFacility activityFacility,
                                                            List<Document> workflowDocuments) {
        log.trace("Entering generateInstallationReport method for activityFacilityId: {}", activityFacility.getId());
        String tenantId = activityFacility.getTenantId();

        String systemType = resolveSystemType(activityFacility);
        BillOfMaterial bom = findBomForActivityFacility(requestInfo, activityFacility, tenantId);
        Map<String, Object> bomData = buildBomData(requestInfo, activityFacility, bom);
        bomData.put(DOCUMENTS_KEY, toPdfDocuments(workflowDocuments));
        List<Asset> assets = searchAssets(requestInfo, activityFacility.getId(), tenantId);
        bomData.putAll(buildSerialNumbersByAssetType(assets, activityFacility.getId()));

        GenerateBOMPdfRequest pdfRequest = GenerateBOMPdfRequest.builder()
                .requestInfo(requestInfo)
                .system(systemType)
                .bomData(bomData)
                .build();

        String fileStoreId = bomService.generateAndSaveBOMPdfToFilestore(pdfRequest, tenantId);
        log.info("BOM installation report PDF generated for activityFacilityId: {}, filestoreId: {}",
                activityFacility.getId(), fileStoreId);
        return new InstallationReportPdf(fileStoreId, bom, assets);
    }

    private String resolveSystemType(ActivityFacility activityFacility) {
        Object systemType = activityFacility.getAdditionalDetails() != null
                ? activityFacility.getAdditionalDetails().get(SYSTEM_TYPE_KEY)
                : null;
        if (systemType == null || String.valueOf(systemType).isBlank()) {
            log.error("systemType missing on activityFacility additionalDetails, activityFacilityId: {}", activityFacility.getId());
            throw new CustomException("BOM_PDF_GENERATION_FAILED",
                    "systemType is missing on activityFacility " + activityFacility.getId() + " - cannot select a BOM report template");
        }
        return String.valueOf(systemType);
    }

    private BillOfMaterial findBomForActivityFacility(RequestInfo requestInfo, ActivityFacility activityFacility, String tenantId) {
        BomSearchCriteria criteria = BomSearchCriteria.builder()
                .activityFacilityId(List.of(activityFacility.getId()))
                .tenantId(tenantId)
                .build();
        BomSearchRequest searchRequest = BomSearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(criteria)
                .build();
        List<BillOfMaterial> boms = bomService.searchBillOfMaterials(searchRequest, 1, 0, tenantId, false, null);
        if (boms == null || boms.isEmpty()) {
            log.error("No BOM found for activityFacilityId: {}", activityFacility.getId());
            throw new CustomException("BOM_PDF_GENERATION_FAILED",
                    "No BOM found for activityFacilityId: " + activityFacility.getId());
        }
        return boms.get(0);
    }

    /**
     * Copies the optional-image ICC Yes/No toggles (BomService.IMAGE_TOGGLE_KEYS) that bom.data lacks
     * from the ICC template saved on the activity facility (additionalDetails.bom). The mobile submit
     * replaces bom.data wholesale and may leave them out, and a missing image toggle would make the
     * report show a blank space instead of "N/A" for a skipped image. A value already in bom.data
     * wins. Only the image toggles are copied - not the BOM section ones (bom_*_applicable), which
     * the report does not read.
     */
    @SuppressWarnings("unchecked")
    static void addMissingImageToggles(Map<String, Object> data, ActivityFacility activityFacility) {
        Object iccTemplate = activityFacility.getAdditionalDetails() != null
                ? activityFacility.getAdditionalDetails().get(ICC_TEMPLATE_KEY)
                : null;
        if (!(iccTemplate instanceof Map)) {
            return;
        }
        Map<String, Object> template = (Map<String, Object>) iccTemplate;
        for (String key : BomService.IMAGE_TOGGLE_KEYS) {
            Object value = template.get(key);
            if (value != null && data.get(key) == null) {
                data.put(key, value);
            }
        }
    }

    private Map<String, Object> buildBomData(RequestInfo requestInfo, ActivityFacility activityFacility, BillOfMaterial bom) {
        Map<String, Object> data = new HashMap<>();
        if (bom.getData() != null) {
            data.putAll(bom.getData());
        }
        addMissingImageToggles(data, activityFacility);
        data.putAll(BomUomUtil.countUnits(data));

        Facility facility = activityFacility.getFacility();
        // facility.getBoundary() is already populated by facility-service on every facility fetch,
        // but with boundary codes (e.g. India_Assam_Darrang), not human-readable names - localize
        // both levels in one call.
        Boundary boundary = (facility != null) ? facility.getBoundary() : null;
        Map<String, String> boundaryNames = localizeBoundary(boundary, requestInfo);
        String projectName = activityFacility.getFieldPlan() != null && activityFacility.getFieldPlan().getProject() != null
                ? (activityFacility.getFieldPlan().getProject().getName() != null ? activityFacility.getFieldPlan().getProject().getName() : null) : null;

        String categoryLabel = nonHealthCategoryLabel(facility);
        data.put("health_facility_name", facility != null ? facility.getFacilityName() : null);
        data.put("facility_section_title", categoryLabel != null
                ? categoryLabel + SECTION_TITLE_SUFFIX : HEALTH_FACILITY_SECTION_TITLE);
        data.put("vendor_name", activityFacility.getStaffVendorName());
        data.put("project_number", activityFacility.getFieldPlan() != null && activityFacility.getFieldPlan().getProject() != null
                ? (activityFacility.getFieldPlan().getProject().getProjectNumber() != null ? activityFacility.getFieldPlan().getProject().getProjectNumber() : null) : null);
        data.put("facility_type", categoryLabel != null ? categoryLabel : (facility != null ? facility.getFacilityType() : null));
        data.put("project_state", boundary != null
                ? boundaryLocalizationUtil.localizedNameOrCode(boundaryNames, boundary.getState()) : null);
        data.put("project_district", boundary != null
                ? boundaryLocalizationUtil.localizedNameOrCode(boundaryNames, boundary.getDistrict()) : null);
        data.put("project_block", boundary != null
                ? boundaryLocalizationUtil.localizedNameOrCode(boundaryNames, boundary.getBlock()) : null);
        data.put("project_date", resolveProjectDate(requestInfo, activityFacility).format(PROJECT_DATE_FORMATTER));
        data.put("po_wo_number", activityFacility.getFieldPlan() != null
                ? activityFacility.getFieldPlan().getPocNumber() : null);
        data.put(INVOICE_NUMBER_KEY, activityFacility.getAdditionalDetails() != null
                ? activityFacility.getAdditionalDetails().get(INVOICE_NUMBER_KEY) : null);
        data.put("report_title", buildReportTitle((String) data.get("health_facility_name"), projectName));
        for (String timeKey : RECORDING_TIME_KEYS) {
            if (data.containsKey(timeKey)) {
                data.put(timeKey, formatRecordingTime(timeKey, data.get(timeKey)));
            }
        }

        return data;
    }

    /**
     * The report label of a non-health facility (ANGANWADI, RAITHA_SAMPARKA_KENDRA); null for every
     * other category (HEALTH, or none), which is reported as a health facility.
     */
    static String nonHealthCategoryLabel(Facility facility) {
        if (facility == null || facility.getFacilityCategory() == null) {
            return null;
        }
        return NON_HEALTH_CATEGORY_LABELS.get(facility.getFacilityCategory().trim().toUpperCase(Locale.ROOT));
    }

    /**
     * Renders a time-of-day value (see {@link #RECORDING_TIME_KEYS}) as {@code hh:mm AM/PM},
     * e.g. {@code 02:30 PM}.
     * <p>
     * Accepts epoch millis, a 24h/12h time ("14:30", "14:30:00", "2:30 PM") or an ISO date-time.
     * A blank value becomes null (the template shows "NA"); a value that cannot be parsed is kept
     * as is rather than dropped.
     */
    private Object formatRecordingTime(String key, Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number number) {
            return Instant.ofEpochMilli(number.longValue()).atZone(ZoneId.systemDefault())
                    .toLocalTime().format(RECORDING_TIME_FORMATTER);
        }
        String text = String.valueOf(value).trim();
        if (text.isEmpty()) {
            return null;
        }
        for (DateTimeFormatter parser : RECORDING_TIME_PARSERS) {
            try {
                return LocalTime.parse(text, parser).format(RECORDING_TIME_FORMATTER);
            } catch (DateTimeParseException ignored) {
                // try the next accepted format
            }
        }
        try {
            return LocalDateTime.parse(text).toLocalTime().format(RECORDING_TIME_FORMATTER);
        } catch (DateTimeParseException ignored) {
            // not an ISO date-time either
        }
        log.warn("Unrecognised {} value '{}', rendering it unchanged", key, text);
        return value;
    }

    /**
     * The report's centered heading, e.g. {@code Chingkhu_Sambei_KA-2525-10-00049}: the health
     * facility name followed by the project name, both underscore-joined and with any inner
     * whitespace turned into underscores.
     * <p>
     * Never null - a missing part is simply left out, and with neither part the template renders an
     * empty heading rather than the raw {@code {{report_title}}} placeholder.
     */
    private String buildReportTitle(String facilityName, String projectNumber) {
        String title = Stream.of(facilityName, projectNumber)
                .filter(Objects::nonNull)
                .map(String::trim)
                .filter(part -> !part.isEmpty())
                .map(part -> part.replaceAll("\\s+", "_"))
                .collect(Collectors.joining("_"));
        if (title.isEmpty()) {
            log.warn("Neither facility name nor project number available - BOM report title left empty");
        }
        return title;
    }

    /**
     * "project_date" business rule: the submission date, updated to the latest resubmission date
     * on every reject-then-resubmit cycle, then frozen once the report is approved.
     * <p>
     * This method only ever runs while handling a SUBMIT_REPORT_A/B action (see
     * ActivityService#updateFacilityWorkflow), i.e. before that action's own transition is
     * recorded in workflow-v2 - so "now" already IS this submission's date, covering both the
     * first submission and every later resubmission. The workflow history lookup only matters for
     * the frozen case: if this ever ran again after approval, it falls back to the last recorded
     * submission's timestamp instead of today's date.
     */
    private LocalDate resolveProjectDate(RequestInfo requestInfo, ActivityFacility activityFacility) {
        List<ProcessInstance> history;
        try {
            history = facilityWorkflowService.getProcessInstanceById(
                    activityFacility.getId(), activityFacility.getTenantId(), requestInfo);
        } catch (Exception e) {
            log.warn("Could not fetch workflow history for activityFacilityId: {}, defaulting project_date to today", activityFacility.getId(), e);
            return LocalDate.now();
        }
        if (history == null) {
            return LocalDate.now();
        }

        boolean alreadyApproved = history.stream()
                .anyMatch(pi -> pi != null && APPROVE_ACTION.equalsIgnoreCase(pi.getAction()));
        if (!alreadyApproved) {
            return LocalDate.now();
        }

        Long latestSubmissionMillis = history.stream()
                .filter(pi -> pi != null && pi.getAction() != null)
                .filter(pi -> SUBMIT_REPORT_A_ACTION.equalsIgnoreCase(pi.getAction()) || SUBMIT_REPORT_B_ACTION.equalsIgnoreCase(pi.getAction()))
                .map(pi -> pi.getAuditDetails() != null ? pi.getAuditDetails().getCreatedTime() : null)
                .filter(Objects::nonNull)
                .max(Long::compareTo)
                .orElse(null);

        return latestSubmissionMillis != null
                ? Instant.ofEpochMilli(latestSubmissionMillis).atZone(ZoneId.systemDefault()).toLocalDate()
                : LocalDate.now();
    }

    /**
     * Groups the serial numbers of the facility's assets by asset type, one bomData entry per type:
     * <pre>
     * "panel_serial_number": [ { "srNo": 1, "serialNumber": "001" }, ... ]
     * </pre>
     * srNo restarts at 1 for each type and follows the order asset-registry returns.
     */
    private Map<String, Object> buildSerialNumbersByAssetType(List<Asset> assets, String activityFacilityId) {
        Map<String, List<Map<String, Object>>> serialNumbersByKey = new LinkedHashMap<>();
        for (String bomDataKey : SERIAL_NUMBER_KEY_BY_ASSET_TYPE.values()) {
            serialNumbersByKey.put(bomDataKey, new ArrayList<>());
        }

        for (Asset asset : assets) {
            if (asset == null || asset.getAssetTypeID() == null) {
                continue;
            }
            String bomDataKey = SERIAL_NUMBER_KEY_BY_ASSET_TYPE.get(asset.getAssetTypeID().toUpperCase());
            if (bomDataKey == null || asset.getSerialNumber() == null || asset.getSerialNumber().isBlank()) {
                continue;
            }
            List<Map<String, Object>> serialNumbers = serialNumbersByKey.get(bomDataKey);
            Map<String, Object> entry = new HashMap<>();
            entry.put(SR_NO_KEY, serialNumbers.size() + 1);
            entry.put(SERIAL_NUMBER_KEY, asset.getSerialNumber());
            serialNumbers.add(entry);
        }

        log.debug("Resolved asset serial numbers for activityFacilityId: {} -> {}", activityFacilityId,
                serialNumbersByKey.entrySet().stream()
                        .map(entry -> entry.getKey() + "=" + entry.getValue().size())
                        .toList());
        return new LinkedHashMap<>(serialNumbersByKey);
    }

    /**
     * All assets recorded against the activity facility. limit is sent explicitly because
     * asset-registry defaults it to 10, which would silently drop serial numbers.
     */
    private List<Asset> searchAssets(RequestInfo requestInfo, String activityFacilityId, String tenantId) {
        AssetSearchRequest searchRequest = AssetSearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(AssetSearchCriteria.builder()
                        .activityFacilityID(activityFacilityId)
                        .tenantId(tenantId)
                        .build())
                .build();

        StringBuilder uri = new StringBuilder(activityConfiguration.getAssetHost())
                .append(activityConfiguration.getAssetSearchUrl())
                .append("?offset=0&limit=").append(activityConfiguration.getAssetSearchLimit());

        try {
            // The endpoint responds with a bare Asset array, not an envelope.
            List<Asset> assets = serviceRequest.fetchResult(uri, searchRequest, new TypeReference<List<Asset>>() {});
            return assets != null ? assets : List.of();
        } catch (Exception e) {
            log.error("Failed to fetch assets for activityFacilityId: {}", activityFacilityId, e);
            throw new CustomException("BOM_PDF_GENERATION_FAILED",
                    "Failed to fetch assets for activityFacility " + activityFacilityId + " - cannot resolve serial numbers");
        }
    }

    /**
     * Selects the workflow documents the report needs - every INSTALLATION_IMAGE-* one plus the
     * appendable types - and flattens them to the raw, ungrouped shape BomService expects under
     * "documents": plain Maps keyed by documentType/fileStoreId.
     * <p>
     * Plain Maps rather than {@link Document} instances on purpose: BomService.enrichBomData reads
     * this list as {@code List<Map<String, Object>>} and would fail on POJO elements. Entries without
     * a fileStoreId are dropped - both downstream consumers ignore them anyway.
     */
    private List<Map<String, Object>> toPdfDocuments(List<Document> workflowDocuments) {
        List<Map<String, Object>> pdfDocuments = new ArrayList<>();
        if (workflowDocuments == null || workflowDocuments.isEmpty()) {
            return pdfDocuments;
        }

        for (Document document : workflowDocuments) {
            if (document == null || document.getDocumentType() == null || document.getFileStoreId() == null) {
                continue;
            }
            if (!isReportDocument(document.getDocumentType())) {
                continue;
            }
            Map<String, Object> pdfDocument = new HashMap<>();
            pdfDocument.put(DOCUMENT_TYPE_KEY, document.getDocumentType());
            pdfDocument.put(FILE_STORE_ID_KEY, document.getFileStoreId());
            pdfDocuments.add(pdfDocument);
        }

        log.debug("Carrying {} of {} workflow documents into the BOM report data",
                pdfDocuments.size(), workflowDocuments.size());
        return pdfDocuments;
    }

    private boolean isReportDocument(String documentType) {
        return documentType.contains(INSTALLATION_IMAGE_DOCUMENT_TYPE_PREFIX)
                || APPENDABLE_DOCUMENT_TYPES.contains(documentType);
    }

    /* State/district/block names for one boundary, resolved in a single localization call. */
    private Map<String, String> localizeBoundary(Boundary boundary, RequestInfo requestInfo) {
        if (boundary == null) {
            return Map.of();
        }
        List<String> boundaryCodes = Stream.of(boundary.getState(), boundary.getDistrict(), boundary.getBlock())
                .filter(Objects::nonNull)
                .toList();
        return boundaryLocalizationUtil.localizeBoundaryCodes(boundaryCodes, requestInfo);
    }
}
