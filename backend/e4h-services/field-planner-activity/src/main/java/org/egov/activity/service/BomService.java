package org.egov.activity.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.exception.ExceptionUtils;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.BomRepository;
import org.egov.activity.service.enrichment.BomEnrichment;
import org.egov.activity.util.ActivityServiceUtil;
import org.egov.activity.util.MDMSUtils;
import org.egov.activity.util.StartupRunner;
import org.egov.activity.validator.BomValidator;
import org.egov.activity.web.models.*;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.producer.Producer;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import static org.egov.activity.util.ActivityConstants.INSTALLATION_IMAGE_DOCUMENT_TYPE_PREFIX;
import static org.egov.activity.util.ActivityConstants.TENANTID;

@Service
@Slf4j
public class BomService {

    // Order matters: documents are appended to the PDF in this documentType order.
    private static final List<String> APPENDABLE_DOCUMENT_TYPES = List.of(
            "ASSET_HANDOVER_DOCUMENT", "WARRANTY_CARD", "INSTALLATION_COMPLETION_CERTIFICATE"
    );

    /**
     * Heading printed above the first appended page of a documentType's section. ingestion-service
     * draws it at the top of that document's first page; types without an entry get no heading.
     */
    private static final Map<String, String> APPENDED_SECTION_HEADINGS = Map.of(
            "WARRANTY_CARD", "Warranty Card"
    );
    private static final String HEADING_KEY = "heading";

    private static final String DOCUMENTS_KEY = "documents";
    private static final String FILE_STORE_ID_KEY = "fileStoreId";

    /**
     * InstallationImages master code of each optional image -> BOM data key of the ICC Yes/No
     * toggle deciding whether it is taken. Hard-coded for now: the master has no field for it.
     */
    private static final Map<String, String> IMAGE_TOGGLE_KEY_BY_MASTER_CODE = Map.of(
            "15", "images_lightning_arrestor_applicable",
            "38", "images_outdoor_light_applicable",
            "39", "images_rms_applicable"
    );

    /** The optional-image toggle keys, for BomPdfService's fallback to the ICC template. */
    static final Collection<String> IMAGE_TOGGLE_KEYS = IMAGE_TOGGLE_KEY_BY_MASTER_CODE.values();

    /** ICC toggle value of an optional image the installer chose not to take. */
    private static final String SKIPPED_TOGGLE_VALUE = "No";
    private static final String NOT_APPLICABLE_TEXT = "N/A";
    /** A space, not "": pdf-service prints its "NA" default in place of an empty value. */
    private static final String NO_NOTE_TEXT = " ";

    private final BomRepository bomRepository;

    private final Producer producer;

    private final ActivityServiceUtil activityServiceUtil;
    private final BomEnrichment bomEnrichment;

    private final BomValidator bomValidator;

    private final ActivityConfiguration activityConfiguration;
    private final MDMSUtils mdmsUtils;

    private ServiceRequestRepository serviceRequest;

    private final StartupRunner startupRunner;

    @Qualifier("objectMapper")
    private final ObjectMapper mapper;

    @Autowired
    public BomService(
            BomRepository bomRepository, BomEnrichment bomEnrichment, ActivityConfiguration activityConfiguration, BomValidator bomValidator, ServiceRequestRepository serviceRequest,
            Producer producer, MDMSUtils mdmsUtils, ActivityServiceUtil activityServiceUtil, StartupRunner startupRunner, @Qualifier("objectMapper") ObjectMapper mapper) {
            this.producer = producer;
            this.activityConfiguration = activityConfiguration;
            this.bomRepository = bomRepository;
            this.bomEnrichment = bomEnrichment;
            this.mdmsUtils = mdmsUtils;
            this.activityServiceUtil = activityServiceUtil;
        this.startupRunner = startupRunner;
        this.mapper = mapper;
            this.bomValidator = bomValidator;
            this.serviceRequest = serviceRequest;
    }

    public List<BillOfMaterial> createBillOfMaterial(BomBulkRequest request) {
        log.info("received request to create bulk fieldplan facility");

        bomValidator.validateCreateBomRequest(request);
        List<BillOfMaterial> billOfMaterials = request.getBillOfMaterials();
        try {
            for (BillOfMaterial billOfMaterial : billOfMaterials) {
                log.info("processing {} valid entities", billOfMaterial);
                bomEnrichment.enrichBomOnCreate(billOfMaterial, request.getRequestInfo());
            }
            producer.push(activityConfiguration.getCreateBOMTopic(), request);
            log.info("successfully created activity facility");
        } catch (Exception exception) {
            log.error("error occurred while creating project facility: {}", ExceptionUtils.getStackTrace(exception));
        }

        return billOfMaterials;
    }

    public List<BillOfMaterial> searchBillOfMaterials(BomSearchRequest request, Integer limit, Integer offset, String tenantId, Boolean includeDeleted, Long lastChangedSince) {
        bomValidator.validateSearchBOMRequest(request, limit, offset, tenantId);
        List<BillOfMaterial> activityFacilities = bomRepository.getBillOfMaterials(request, limit, offset, tenantId, includeDeleted, lastChangedSince);
        return activityFacilities;
    }

    public Integer countAllBillOfMaterials(BomSearchRequest request, String tenantId, Long lastChangedSince, Boolean includeDeleted) {
        return bomRepository.getBillOfMaterialsCount(request, tenantId, lastChangedSince, includeDeleted);
    }

    public BomBulkRequest updateBillOfMaterials(BomBulkRequest request) {
        /*
         * Validate the update activity request
         */
        bomValidator.validateCreateBomRequest(request);
        log.info("Update activity facility request validated");

        /*
         * Search for installation plan based on installation plan IDs provided in the request
         */
        List<BillOfMaterial> bomListFromDB = searchBillOfMaterials(
                getSearchBOMRequest(request.getBillOfMaterials(), request.getRequestInfo()),
                activityConfiguration.getMaxLimit(), activityConfiguration.getDefaultOffset(),
                request.getBillOfMaterials().get(0).getTenantId(), false, null);
        log.info("Fetched activities for update request");

        /*
         * Validate the update installation plan request against the installation plans fetched from the database
         */
        bomValidator.validateUpdateAgainstDB(request.getBillOfMaterials(), bomListFromDB);

        /*
         * Process each project in the update request
         */
        for (BillOfMaterial billOfMaterial : request.getBillOfMaterials()) {
            processBOMUpdate(request, billOfMaterial, bomListFromDB);
        }

        return request;
    }

    public byte[] generateBOMPdf(GenerateBOMPdfRequest request, String tenantId){
        String bomType = request.getSystem();
        if(bomType==null)
            throw new CustomException("BOM_PDF", "System Type is required");
        String pdfKey = startupRunner.getConfigMap().get(bomType);
        if (pdfKey == null) {
            throw new CustomException("BOM_PDF", "Unknown System Type: " + bomType);
        }
        enrichBomData(request);
        return getBOMPdfFile(pdfKey, tenantId, request);
    }

    public String generateAndSaveBOMPdfToFilestore(GenerateBOMPdfRequest request, String tenantId){
        String bomType = request.getSystem();
        if(bomType==null)
            throw new CustomException("BOM_PDF", "System Type is required");
        String pdfKey = startupRunner.getConfigMap().get(bomType);
        if (pdfKey == null) {
            throw new CustomException("BOM_PDF", "Unknown System Type: " + bomType);
        }

        // Must run before enrichBomData, which overwrites bom.documents with only the grouped
        // INSTALLATION_IMAGE-* entries used for in-PDF image rendering.
        List<Map<String, Object>> documentsToAppend = extractAppendableDocuments(request.getBomData());

        enrichBomData(request);

        String pdfFilestoreId = uploadBOMPdfFilestore(pdfKey, tenantId, request);
        return appendBomDocumentsToPdf(pdfFilestoreId, tenantId, documentsToAppend);
    }

    /**
     * Appends any ASSET_HANDOVER_DOCUMENT / WARRANTY_CARD / INSTALLATION_COMPLETION_CERTIFICATE documents attached to the
     * BOM onto the end of the generated PDF via ingestion-service, returning the merged fileStoreId.
     * If no such documents are present, the original PDF fileStoreId is returned unchanged.
     */
    private String appendBomDocumentsToPdf(String parentFilestoreId, String tenantId, List<Map<String, Object>> documentsToAppend) {
        if (documentsToAppend.isEmpty()) {
            return parentFilestoreId;
        }

        Map<String, Object> appendRequest = new HashMap<>();
        appendRequest.put("tenantId", tenantId);
        appendRequest.put("module", activityConfiguration.getIngestionDocumentAppendModule());
        appendRequest.put("parentFileStoreId", parentFilestoreId);
        appendRequest.put(DOCUMENTS_KEY, documentsToAppend);

        String url = activityConfiguration.getIngestionServiceHost() + activityConfiguration.getIngestionDocumentAppendUrl();
        Object response = serviceRequest.fetchResult(new StringBuilder(url), appendRequest);

        Map<String, Object> appendResponse = mapper.convertValue(response, Map.class);
        String mergedFilestoreId = appendResponse != null ? (String) appendResponse.get(FILE_STORE_ID_KEY) : null;
        if (mergedFilestoreId == null) {
            throw new CustomException("ERROR_PDF_DOCUMENT_APPEND", "No fileStoreId returned from document append");
        }
        return mergedFilestoreId;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> extractAppendableDocuments(Map<String, Object> bomData) {
        if (bomData == null || !(bomData.get(DOCUMENTS_KEY) instanceof List<?> rawDocuments)) {
            return Collections.emptyList();
        }

        // Raw bom.documents entries carry a singular fileStoreId (same shape enrichBomData itself
        // reads via document.get(FILE_STORE_ID_KEY) below). Depending on Jackson default-typing metadata
        // on the incoming request, each element may already be a LinkedHashMap or a concrete POJO
        // (e.g. Document) - convertValue normalizes either case to a plain Map.
        List<Map<String, Object>> documents = new ArrayList<>();
        for (Object rawDocument : rawDocuments) {
            documents.add(mapper.convertValue(rawDocument, Map.class));
        }

        // Group by documentType in APPENDABLE_DOCUMENT_TYPES order (all ASSET_HANDOVER_DOCUMENT
        // documents first, then all WARRANTY_CARD, then all INSTALLATION_COMPLETION_CERTIFICATE), not
        // source order. Within a type the source (upload) order is kept.
        List<Map<String, Object>> ordered = new ArrayList<>();
        for (String documentType : APPENDABLE_DOCUMENT_TYPES) {
            String heading = APPENDED_SECTION_HEADINGS.get(documentType);
            for (Map<String, Object> document : documents) {
                if (document.get(FILE_STORE_ID_KEY) != null && documentType.equals(document.get("documentType"))) {
                    if (heading != null) {
                        // Only the section's first document carries the heading.
                        document = new HashMap<>(document);
                        document.put(HEADING_KEY, heading);
                        heading = null;
                    }
                    ordered.add(document);
                }
            }
        }
        return ordered;
    }

    /**
     * The client sends the raw, ungrouped documents array nested inside "bom.documents" (not as
     * a sibling field on the request), and the PDF service reads tenantId from "bom.tenantId".
     * For every image the request's system type requires, this combines the fileStoreIds of all raw
     * entries whose documentType is "INSTALLATION_IMAGE-&lt;code&gt;" into one grouped entry, with
     * documentName resolved from that code's description, then overwrites "bom.documents" with the
     * grouped result.
     * <p>
     * Only the images the system type declares are emitted, in the order that system type defines -
     * an AC_ON_GRID_THREE_PHASE report must not carry the DC-only sections, and the master's array
     * order is not the report's order.
     */
    @SuppressWarnings("unchecked")
    private void enrichBomData(GenerateBOMPdfRequest request) {
        Map<String, Object> bomData = request.getBomData();
        if (bomData == null) {
            return;
        }
        bomData.put("tenantId", TENANTID);

        Object rawDocuments = bomData.get(DOCUMENTS_KEY);
        List<Map<String, Object>> documents = rawDocuments instanceof List
                ? (List<Map<String, Object>>) rawDocuments
                : Collections.emptyList();

        List<InstallationImageMaster> installationImages =
                installationImagesForSystem(request.getRequestInfo(), request.getSystem());

        bomData.put(DOCUMENTS_KEY, groupInstallationImages(installationImages, documents, bomData));
    }

    /**
     * Builds one positional entry per image of the system type (see the comment inside). An image
     * whose ICC toggle (IMAGE_TOGGLE_KEY_BY_MASTER_CODE) is "No" in bomData was skipped on
     * purpose: it carries no file, even if one was uploaded before the toggle was switched off, and
     * its naText is "N/A" so the report prints that under the heading instead of a blank space.
     */
    static List<BomPdfDocument> groupInstallationImages(List<InstallationImageMaster> installationImages,
                                                        List<Map<String, Object>> documents,
                                                        Map<String, Object> bomData) {
        // Every image required by this system type gets an entry so its documentName always renders,
        // even when no matching upload exists — fileStoreIds is just empty in that case.
        //
        // The pdf-service data-config for every bom_* report looks up each section by POSITION -
        // "installation_image_1_title" reads documents[documentType=='INSTALLATION_IMAGE-1'],
        // "_2_title" reads '-2', and so on sequentially. It does NOT know about MDMS codes at all.
        // So the emitted documentType here must be the 1-based position of this image within THIS
        // system type's sorted list (INSTALLATION_IMAGE-1, -2, -3, ...), never the raw MDMS code -
        // codes are scattered arbitrarily across 1-46 and hardly ever match their position (e.g. for
        // AC_OFF_GRID the 2nd required image is master code 33, not code 2). Emitting the raw code
        // here silently dropped every image whose code fell outside the mapping's slot range, and
        // produced "NA" for slots whose literal code number happened to belong to a different
        // system type. Raw uploads are still matched by their true master code (uploads are tagged
        // INSTALLATION_IMAGE-<code> by the field app), only the outgoing documentType is positional.
        List<BomPdfDocument> groupedDocuments = new ArrayList<>();
        int position = 1;
        for (InstallationImageMaster installationImage : installationImages) {
            String masterDocumentType = INSTALLATION_IMAGE_DOCUMENT_TYPE_PREFIX + installationImage.getCode();
            String positionalDocumentType = INSTALLATION_IMAGE_DOCUMENT_TYPE_PREFIX + position;

            boolean skipped = isSkipped(installationImage, bomData);
            List<String> fileStoreIds = skipped
                    ? new ArrayList<>()
                    : documents.stream()
                    .filter(document -> masterDocumentType.equals(document.get("documentType")) && document.get(FILE_STORE_ID_KEY) != null)
                    .map(document -> String.valueOf(document.get(FILE_STORE_ID_KEY)))
                    .collect(Collectors.toList());

            groupedDocuments.add(BomPdfDocument.builder()
                    .documentType(positionalDocumentType)
                    .documentName(installationImage.getDescription())
                    .fileStoreIds(fileStoreIds)
                    .naText(skipped ? NOT_APPLICABLE_TEXT : NO_NOTE_TEXT)
                    .build());
            position++;
        }
        return groupedDocuments;
    }

    private static boolean isSkipped(InstallationImageMaster installationImage, Map<String, Object> bomData) {
        String applicableKey = IMAGE_TOGGLE_KEY_BY_MASTER_CODE.get(installationImage.getCode());
        if (applicableKey == null || bomData == null) {
            return false;
        }
        Object toggle = bomData.get(applicableKey);
        return toggle != null && SKIPPED_TOGGLE_VALUE.equalsIgnoreCase(String.valueOf(toggle).trim());
    }

    /**
     * The active InstallationImages entries that declare this system type, sorted by the order that
     * system type gives them. An entry whose system_types does not list the system type is dropped:
     * that image is not part of this system's installation report.
     */
    private List<InstallationImageMaster> installationImagesForSystem(RequestInfo requestInfo, String systemType) {
        List<InstallationImageMaster> allImages = mdmsUtils.fetchInstallationImages(requestInfo, TENANTID);

        List<InstallationImageMaster> imagesForSystem = allImages.stream()
                .filter(image -> !Boolean.FALSE.equals(image.getActive()))
                .filter(image -> image.getOrderBySystemType() != null
                        && image.getOrderBySystemType().containsKey(systemType))
                .sorted(Comparator.comparingDouble(image -> image.getOrderBySystemType().get(systemType)))
                .collect(Collectors.toList());

        if (imagesForSystem.isEmpty()) {
            // Not fatal - the rest of the report is still valid - but it always means the master and
            // the system type codes have drifted apart, so it must be visible in the logs.
            log.warn("No InstallationImages entry declares system type {} - the report will carry no images. " +
                    "Checked {} master entries.", systemType, allImages.size());
        } else {
            log.debug("Rendering {} of {} InstallationImages entries for system type {}",
                    imagesForSystem.size(), allImages.size(), systemType);
        }
        return imagesForSystem;
    }

    private BomSearchRequest getSearchBOMRequest(List<BillOfMaterial> billOfMaterials, RequestInfo requestInfo) {
        List<String> activityFacilityIds = billOfMaterials.stream().map(BillOfMaterial::getId).toList();
        BomSearchCriteria criteria = BomSearchCriteria.builder().ids(activityFacilityIds).tenantId(billOfMaterials.get(0).getTenantId()).build();
        return BomSearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(criteria)
                .build();
    }

    private void processBOMUpdate(BomBulkRequest request, BillOfMaterial billOfMaterial, List<BillOfMaterial> bomListFromDB) {
        /*
         * Convert activity facility ID to string for comparison
         */
        String bomId = String.valueOf(billOfMaterial.getId());

        /*
         * Find the activity from the database that matches the current project ID
         */
        BillOfMaterial bomFromDB = findBOMById(bomId, bomListFromDB);

        if (bomFromDB != null) {
            /*
             * Merge additional details of the project from the request and project from DB
             */
            activityServiceUtil.mergeBOMAdditionalDetails(billOfMaterial, bomFromDB);

            handleUpdateBOM(request, billOfMaterial, bomFromDB);

        }
    }

    private void handleUpdateBOM(BomBulkRequest request, BillOfMaterial billOfMaterial, BillOfMaterial bomFromDB) {

        /*
         * Ensure that no other properties are being updated besides the start and end dates
         */
        if (!isValidCascadingUpdate(bomFromDB, billOfMaterial)) {
            throw new CustomException(
                    "ACTIVITY_CASCADE_UPDATE_ERROR",
                    "Can only update Activity facility dates, geographyDetails and additional details if cascade Installation Plan date update true"
            );
        }

        /*
         * Update lastModifiedTime and lastModifiedBy for the activity
         */
        bomEnrichment.enrichFieldPlanRequestOnUpdate(billOfMaterial, bomFromDB, request.getRequestInfo());

        /*
         * Check and enrich cascading project dates and push the update to the message broker
         */
        producer.push(activityConfiguration.getUpdateBOMTopic(), request);
    }

    private boolean isValidCascadingUpdate(BillOfMaterial bomFromDB, BillOfMaterial billOfMaterial) {
        // Check if only allowed fields are being updated
        return Objects.equals(bomFromDB.getId(), billOfMaterial.getId()) &&
                Objects.equals(bomFromDB.getTenantId(), billOfMaterial.getTenantId()) &&
                Objects.equals(bomFromDB.getFacilityId(), billOfMaterial.getFacilityId());
        // Note: We allow assignedUser, data, active, additionalDetails to be different
    }

    private BillOfMaterial findBOMById(String bomId, List<BillOfMaterial> bomListFromDB) {
        /*
         * Find and return the activity with the matching ID from the list of activity fetched from the database
         */
        return bomListFromDB.stream()
                .filter(p -> bomId.equals(String.valueOf(p.getId())))
                .findFirst()
                .orElse(null);
    }

    public byte[] getBOMPdfFile(String key, String tenantId, GenerateBOMPdfRequest request) {

        String url = activityConfiguration.getPdfServiceHost() + activityConfiguration.getPdfCreateNoSaveUrl()+ "?key="+key+"&tenantId="+tenantId;
        Object response = serviceRequest.fetchResultBOMBytes(new StringBuilder(url), request);

        byte[] pdfDoc = mapper.convertValue(response, byte[].class);
        if(pdfDoc == null){
            throw new CustomException(
                    "ERROR_PDF_GENERATION",
                    "Error occured while generating PDF"
            );
        }
        return pdfDoc;
    }

    public String uploadBOMPdfFilestore(String key, String tenantId, GenerateBOMPdfRequest request) {

        String url = activityConfiguration.getPdfServiceHost() + activityConfiguration.getPdfCreateSaveFilestore()+ "?key="+key+"&tenantId="+tenantId;
        Object response = serviceRequest.fetchResult(new StringBuilder(url), request);

        Map<String, Object> pdfDoc = mapper.convertValue(response, Map.class);
        if(pdfDoc == null){
            throw new CustomException(
                    "ERROR_PDF_GENERATION",
                    "Error occured while generating PDF"
            );
        }
        List<String> filestoreIds = (List<String>) pdfDoc.get("filestoreIds");
        if (filestoreIds == null || filestoreIds.isEmpty()) {
            throw new CustomException("ERROR_PDF_GENERATION", "No filestoreId returned");
        }
        return filestoreIds.get(0);
    }


}
