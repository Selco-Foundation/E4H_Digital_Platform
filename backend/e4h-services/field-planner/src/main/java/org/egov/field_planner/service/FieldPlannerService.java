package org.egov.field_planner.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.common.contract.models.AuditDetails;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.models.core.AdditionalFields;
import org.egov.common.models.core.Field;
import org.egov.common.models.core.SearchResponse;
import org.egov.common.producer.Producer;
import org.egov.common.validator.Validator;
import org.egov.field_planner.config.FieldPlannerConfiguration;
import org.egov.field_planner.repository.FieldPlannerRepository;
import org.egov.field_planner.service.enrichment.FieldPlannerEnrichment;
import org.egov.field_planner.util.FieldPlannerServiceUtil;
import org.egov.field_planner.util.MDMSUtils;
import org.egov.field_planner.validator.FieldPlannerValidator;
import org.egov.field_planner.web.models.*;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;
import java.util.stream.Collectors;

import static org.egov.field_planner.util.FieldPlannerConstants.*;

@Service
@Slf4j
public class FieldPlannerService {

    private final FieldPlannerValidator fieldPlannerValidator;
    private final FieldPlannerRepository fieldPlannerRepository;
    private final Producer producer;
    private final FieldPlannerEnrichment fieldPlannerEnrichment;

    private final FieldPlannerServiceUtil fieldPlanServiceUtil;

    private final List<Validator<FieldPlanFacilityBulkRequest, FieldPlanFacility>> validators;
    private final FieldPlannerConfiguration fieldPlannerConfiguration;
    private final MDMSUtils mdmsUtils;
    private final ServiceRequestRepository serviceRequestRepository;

    private final FieldPlannerFacilityService facilityService;

    private final FieldPlanTemplateService fieldPlanTemplateService;

    private final FieldPlannerAnalyticsService fieldPlannerAnalyticsService;

    @Autowired
    @Qualifier("objectMapper")
    ObjectMapper mapper;

    @Autowired
    public FieldPlannerService(
            FieldPlannerRepository fieldPlannerRepository, List<Validator<FieldPlanFacilityBulkRequest, FieldPlanFacility>> validators, FieldPlannerFacilityService facilityService,
            FieldPlannerValidator fieldPlannerValidator, FieldPlannerEnrichment fieldPlannerEnrichment, FieldPlannerConfiguration fieldPlannerConfiguration,
            Producer producer, MDMSUtils mdmsUtils, FieldPlannerServiceUtil fieldPlanServiceUtil, ServiceRequestRepository serviceRequestRepository,
            FieldPlanTemplateService fieldPlanTemplateService, FieldPlannerAnalyticsService fieldPlannerAnalyticsService) {
            this.fieldPlannerValidator = fieldPlannerValidator;
            this.producer = producer;
            this.fieldPlannerConfiguration = fieldPlannerConfiguration;
            this.fieldPlannerRepository = fieldPlannerRepository;
            this.fieldPlannerEnrichment = fieldPlannerEnrichment;
            this.mdmsUtils = mdmsUtils;
            this.validators = validators;
            this.fieldPlanServiceUtil = fieldPlanServiceUtil;
            this.serviceRequestRepository = serviceRequestRepository;
            this.facilityService = facilityService;
            this.fieldPlanTemplateService = fieldPlanTemplateService;
            this.fieldPlannerAnalyticsService = fieldPlannerAnalyticsService;
    }

    public FieldPlanRequest createFieldPlan(FieldPlanRequest fieldPlanRequest) {
        log.trace("Entering createFieldPlan method");
        log.info("Starting installation plan creation request");

        fieldPlannerValidator.validateCreateFieldPlanRequest(fieldPlanRequest);
        log.debug("Installation plan creation request validated successfully");

        for (FieldPlan fieldPlan : fieldPlanRequest.getFieldPlans()) {
            log.trace("Processing installation plan for tenant: {}", fieldPlan.getTenantId());

            String baseName = getStateActivitiesYearFormat(fieldPlanRequest, fieldPlan.getTenantId(), fieldPlan);
//            String baseName = "KA-MT_HO-2024";
            if(baseName == null){
                log.error("Cannot generate installation plan name for tenant: {}", fieldPlan.getTenantId());
                throw new CustomException("FORMAT ERROR", "Cannot generate the installation plan name");
            }
            log.debug("Generated base name for installation plan: {}", baseName);

            fieldPlan.setName(baseName);
            NameResult result = CheckDuplicateAndGenerateName(fieldPlan);
            if (result.isDuplicate()) {
                fieldPlan.setIsDuplicate(true);
                fieldPlan.setName(result.getGeneratedName());
                log.info("Duplicate installation plan name found, using generated name: {}", result.getGeneratedName());
            } else {
                log.debug("No duplicate found, using base name: {}", result.getGeneratedName());
            }

            fieldPlannerEnrichment.enrichFieldPlanOnCreate(fieldPlan, fieldPlanRequest.getRequestInfo());
            log.info("Installation plan enriched with ID: {} and audit details", fieldPlan.getId());

            producer.push(fieldPlannerConfiguration.getSaveFieldPlanTopic(), fieldPlanRequest);
            log.info("Installation plan creation request pushed to Kafka topic: {}", fieldPlannerConfiguration.getSaveFieldPlanTopic());
        }

        // One FIELD_PLAN_CREATE event per plan, after the persister push so a rejected create
        // publishes nothing. Outside the loop because the loop pushes the whole request each pass
        // (best-effort, never throws).
        fieldPlannerAnalyticsService.publishCreateEvents(fieldPlanRequest);

        log.info("Installation plan creation request processed successfully");
        log.trace("Exiting createFieldPlan method");
        return fieldPlanRequest;
    }

    public FieldPlanRequest updateFieldPlan(FieldPlanRequest request) {
        log.trace("Entering updateFieldPlan method");
        log.info("Starting installation plan update request");

        /*
         * Validate the update fieldPlan request
         */
        fieldPlannerValidator.validateUpdateFieldPlanRequest(request);
        log.debug("Installation plan update request validated successfully");

        /*
         * Search for installation plan based on installation plan IDs provided in the request
         */
        List<FieldPlan> fieldPlansFromDB = searchFieldPlan(
                getSearchFieldPlanRequest(request.getFieldPlans(), request.getRequestInfo()),
                fieldPlannerConfiguration.getMaxLimit(), fieldPlannerConfiguration.getDefaultOffset(),
                request.getFieldPlans().get(0).getTenantId(), false, null, null, null);
        log.info("Fetched {} installation plans from database for update", fieldPlansFromDB.size());

        /*
         * Validate the update installation plan request against the installation plans fetched from the database
         */
        fieldPlannerValidator.validateUpdateAgainstDB(request.getFieldPlans(), fieldPlansFromDB);
        log.debug("Installation plan update request validated against database records");

        /*
         * Process each fieldPlan in the update request
         */
        for (FieldPlan fieldPlan : request.getFieldPlans()) {
            log.trace("Processing update for installation plan ID: {}", fieldPlan.getId());
            processFieldPlanUpdate(request, fieldPlan, fieldPlansFromDB);
        }

        log.info("Installation plan update request processed successfully");
        log.trace("Exiting updateFieldPlan method");
        return request;
    }

    public Integer countAllFieldPlans(FieldPlanSearchRequest request, String tenantId, Long lastChangedSince, Boolean includeDeleted) {
        log.trace("Entering countAllFieldPlans method");
        log.debug("Counting installation plans for tenant: {}", tenantId);
        Integer count = fieldPlannerRepository.getFieldPlanCount(request, tenantId, lastChangedSince, includeDeleted);
        log.debug("Installation plan count: {}", count);
        log.trace("Exiting countAllFieldPlans method");
        return count;
    }

    public NameResult CheckDuplicateAndGenerateName(FieldPlan fieldPlan) {
        log.trace("Entering CheckDuplicateAndGenerateName method for installation plan");
        boolean isDuplicate = false;
        String baseName = fieldPlan.getName();
        String generatedName = baseName;
        log.debug("Checking for duplicate name with base name: {}", baseName);

        List<FieldPlan> fieldPlans = fieldPlannerRepository.getHighestFielPlanName(fieldPlan);
        if (fieldPlans!=null && !fieldPlans.isEmpty()){
            FieldPlan fieldPlanDB = fieldPlans.get(0);
            isDuplicate = true;
            int nextSuffix = extractAndIncrementSuffix(fieldPlanDB.getName(), baseName);
            generatedName = baseName+ "-" + nextSuffix;
            log.debug("Duplicate found, generated name with suffix: {}", generatedName);
        } else {
            log.debug("No duplicate found, using base name");
        }

        log.trace("Exiting CheckDuplicateAndGenerateName method");
        return new NameResult(isDuplicate, generatedName);
    }

    private int extractAndIncrementSuffix(String existingName, String baseName) {
        log.trace("Entering extractAndIncrementSuffix method");
        if (existingName == null || !existingName.startsWith(baseName)) {
            log.debug("Existing name does not start with base name, returning suffix 1");
            return 1;
        }

        try {
            // Extract the part after base name
            String suffixPart = existingName.substring(baseName.length());

            // Remove leading dash if present
            if (suffixPart.startsWith("-")) {
                suffixPart = suffixPart.substring(1);
            }

            // Parse the suffix number
            int currentSuffix = Integer.parseInt(suffixPart);
            int nextSuffix = currentSuffix + 1;
            log.debug("Extracted suffix: {}, next suffix: {}", currentSuffix, nextSuffix);
            log.trace("Exiting extractAndIncrementSuffix method");
            return nextSuffix;

        } catch (NumberFormatException e) {
            log.warn("Could not parse suffix from existing name: {}, defaulting to suffix 1", existingName);
            return 1;
        }
    }

    private String getStateActivitiesYearFormat(FieldPlanRequest request, String tenantId, FieldPlan fieldPlan) {
        log.trace("Entering getStateActivitiesYearFormat method");
        log.debug("Generating installation plan name format for tenant: {}", tenantId);

        Object mdmsData = mdmsUtils.mDMSCall(request, tenantId);
        String mdmsRes = "$.MdmsRes.";
        final String jsonPathForActivities = mdmsRes + MDMS_COMMON_MASTERS_MODULE_NAME + "." + MASTER_ACTIVITIES;
        final String jsonPathForStateInfo = mdmsRes + MDMS_COMMON_MASTERS_MODULE_NAME + "." + MASTER_STATE_INFO;

        List<Object> activitiesRes = null;
        List<Object> stateInfoRes = null;
        String baseName = null;
        String stateCode = null;
        String concatenatedActivityCode = null;
        Map<String, Object> geographyDetails = fieldPlan.getGeographyDetails();
        String stateBoundary = (String)geographyDetails.get("state");
        stateCode = boundaryCodeToCode(stateBoundary);
//        String state = fieldPlanServiceUtil.extractStateName(stateBoundary);
        List<Map<String, Object>> activities = fieldPlan.getActivities();
        log.debug("Extracted state: {}, activities count: {}", stateCode, activities.size());

        try {
            activitiesRes = JsonPath.read(mdmsData, jsonPathForActivities);
            stateInfoRes = JsonPath.read(mdmsData, jsonPathForStateInfo);
//            for (Object map : stateInfoRes) {
//                LinkedHashMap<String, Object> stateInfo = (LinkedHashMap<String, Object>) map;
//                String name = (String) stateInfo.get("name");
//                if (state.equalsIgnoreCase(name)) {
//                    stateCode = (String) stateInfo.get("code");
//                    break;
//                }
//            }

            concatenatedActivityCode = activities.stream()
                    .map(activity -> (String) activity.get("code"))
                    .collect(Collectors.joining("_"));
            log.debug("Concatenated activity codes: {}", concatenatedActivityCode);

            LocalDateTime endDate = LocalDateTime.ofInstant(
                    Instant.ofEpochMilli(fieldPlan.getEndDate()),
                    ZoneId.systemDefault()
            );
            int endYear = endDate.getYear();
            log.debug("Extracted end year: {}", endYear);

            baseName = String.format("%s-%s-%s", stateCode, concatenatedActivityCode, endYear);
            log.debug("Generated base name: {}", baseName);
        } catch (Exception e) {
            log.error("Error generating installation plan name format for tenant: {}", tenantId, e);
            throw new CustomException("JSONPATH_ERROR", "Failed to parse mdms response");
        }

        log.trace("Exiting getStateActivitiesYearFormat method");
        return baseName;
    }

    /**
     * Checks if any data that affects installation plan name generation has changed
     * Name is affected by: endDate, activity, address.boundary (state)
     */
    private boolean hasNameAffectingDataChanged(FieldPlan fieldPlan, FieldPlan fieldPlanFromDB) {
        log.trace("Entering hasNameAffectingDataChanged method for installation plan ID: {}", fieldPlan.getId());
        // Check if end date changed
        if (!Objects.equals(fieldPlan.getEndDate(), fieldPlanFromDB.getEndDate())) {
            log.info("End date changed for installation plan: {} - name regeneration needed", fieldPlan.getId());
            log.trace("Exiting hasNameAffectingDataChanged method");
            return true;
        }

        // Check if activity details changed
        List<Map<String, Object>> currentActivities = fieldPlan.getActivities() != null ? fieldPlan.getActivities() : null;
        List<Map<String, Object>> existingActivities = fieldPlanFromDB.getActivities() != null ? fieldPlanFromDB.getActivities() : null;
        if (!Objects.equals(currentActivities, existingActivities)) {
            log.info("Activity list changed for installation plan: {} - name regeneration needed", fieldPlan.getId());
            log.trace("Exiting hasNameAffectingDataChanged method");
            return true;
        }

        log.info("No name-affecting data changed for installation plan: {}", fieldPlan.getId());
        log.trace("Exiting hasNameAffectingDataChanged method");
        return false;
    }

    /**
     * Handles installation plan name regeneration during updates
     * Compares the new base name with existing name and updates if different
     */
    private void handleFieldPlanNameUpdate(FieldPlanRequest request, FieldPlan fieldPlan, FieldPlan fieldPlanFromDB) {
        log.trace("Entering handleFieldPlanNameUpdate method for installation plan ID: {}", fieldPlan.getId());
        try {

            // Check if name-affecting data has changed
            if (!hasNameAffectingDataChanged(fieldPlan, fieldPlanFromDB)) {
                log.info("No name-affecting data changed for installation plan: {}, keeping existing name: {}",
                        fieldPlan.getId(), fieldPlanFromDB.getName());
                return;
            }

            String newBaseName = getStateActivitiesYearFormat(request, fieldPlan.getTenantId(), fieldPlan);
//            String baseName = "KA-MT_HO-2024";
            if(newBaseName == null){
                throw new CustomException("FORMAT ERROR", "Cannot generate the installation plan name");
            };

            String existingName = fieldPlanFromDB.getName();
            // Extract base name from existing name (remove any suffix like -1, -2, etc.)
            String existingBaseName = removeLastSuffix(existingName);
            if (newBaseName.equals(existingBaseName)) {
                log.info("Installation Plan name unchanged. Existing: {}, New base: {}", existingName, newBaseName);
                return;
            }

            log.info("Installation Plan name needs update. Existing: {}, New: {}", existingName, newBaseName);
            fieldPlan.setName(newBaseName);
            NameResult result = CheckDuplicateAndGenerateName(fieldPlan);
            if (result.isDuplicate()) {
                fieldPlan.setIsDuplicate(true);
                fieldPlan.setName(result.getGeneratedName());
                log.info("Duplicate found, using generated name: {}", result.getGeneratedName());
            } else {
                log.debug("No duplicate found, using base name: {}", result.getGeneratedName());
            }

        } catch (Exception e) {
            log.error("Error handling installation plan name update for installation plan ID: {}", fieldPlan.getId(), e);
            // Don't throw exception - continue with update even if name generation fails
        }
        log.trace("Exiting handleFieldPlanNameUpdate method");
    }

    public static String removeLastSuffix(String code) {
        log.trace("Entering removeLastSuffix method");
        if (code == null || code.isEmpty()) {
            log.debug("Code is null or empty, returning as is");
            return code;
        }

        int lastDash = code.lastIndexOf('-');
        if (lastDash == -1) {
            log.debug("No dash found in code, returning as is");
            return code; // pas de tiret donc rien à enlever
        }

        String suffix = code.substring(lastDash + 1);

        // Vérifie si le suffixe est numérique OU alphanumérique
        if (suffix.matches("[A-Za-z0-9]+")) {
            String result = code.substring(0, lastDash);
            log.debug("Removed suffix: {} from code: {}, result: {}", suffix, code, result);
            log.trace("Exiting removeLastSuffix method");
            return result; // enlève le suffixe
        }

        log.debug("Suffix does not match pattern, returning original code");
        log.trace("Exiting removeLastSuffix method");
        return code; // si le suffixe contient autre chose, on garde
    }

    /* Construct Installation Plan Request object for search which contains installation plan id and tenantId */
    private FieldPlanSearchRequest getSearchFieldPlanRequest(List<FieldPlan> fieldPlans, RequestInfo requestInfo) {
        log.trace("Entering getSearchFieldPlanRequest method");
        log.debug("Building search request for {} installation plans", fieldPlans.size());
        List<String> fieldPlanIds = fieldPlans.stream().map(FieldPlan::getId).toList();
        FieldPlanSearchCriteria criteria = FieldPlanSearchCriteria.builder().ids(fieldPlanIds).tenantId(fieldPlans.get(0).getTenantId()).build();
        FieldPlanSearchRequest result = FieldPlanSearchRequest.builder()
                .requestInfo(requestInfo)
                .fieldPlan(criteria)
                .build();
        log.trace("Exiting getSearchFieldPlanRequest method");
        return result;
    }

    public List<FieldPlan> searchFieldPlan(FieldPlanSearchRequest request, Integer limit, Integer offset, String tenantId, Boolean includeDeleted, Long lastChangedSince, Long createdFrom, Long createdTo) {
        log.trace("Entering searchFieldPlan method");
        log.info("Starting installation plan search for tenant: {}", tenantId);

        fieldPlannerValidator.validateSearchFieldPlanRequest(request, limit, offset, tenantId, createdFrom, createdTo);
        log.debug("Installation plan search request validated, limit: {}, offset: {}", limit, offset);

        List<FieldPlan> fieldPlanList = fieldPlannerRepository.getFieldPlans(request, limit, offset, tenantId, includeDeleted, lastChangedSince, createdFrom, createdTo);
        log.info("Installation plan search completed, found {} results", fieldPlanList.size());
        log.trace("Exiting searchFieldPlan method");
        return fieldPlanList;
    }

    private void processFieldPlanUpdate(FieldPlanRequest request, FieldPlan fieldPlan, List<FieldPlan> fieldPlansFromDB) {
        log.trace("Entering processFieldPlanUpdate method for installation plan ID: {}", fieldPlan.getId());
        /*
         * Convert installation plan ID to string for comparison
         */
        String fieldPlanId = String.valueOf(fieldPlan.getId());

        /*
         * Find the fieldPlan from the database that matches the current fieldPlan ID
         */
        FieldPlan fielPlanFromDB = findFieldPlanById(fieldPlanId, fieldPlansFromDB);
        boolean isCascadingFieldPlanDateUpdate = request.isCascadingFieldPlanDateUpdate();
        log.debug("Cascading installation plan date update: {}", isCascadingFieldPlanDateUpdate);

        if (fielPlanFromDB != null) {
            /*
             * Check if geography details (boundary codes) have changed and unlink facilities if needed
             */
//            handleFacilityUnlinkingOnGeographyChange(request, fieldPlan, fielPlanFromDB);

            /*
             * Merge additional details of the fieldPlan from the request and fieldPlan from DB
             */
            fieldPlanServiceUtil.mergeAdditionalDetails(fieldPlan, fielPlanFromDB);
            log.debug("Merged additional details for installation plan ID: {}", fieldPlanId);

            /*
             * Handle cases where cascading installation plan date update is true
             */
            if (isCascadingFieldPlanDateUpdate) {
                log.info("Processing cascading installation plan date update for installation plan ID: {}", fieldPlanId);
                // Read before the update: analytics only tracks the update that schedules the plan,
                // so it needs the status the plan came from to ignore the DRAFT edits before it.
                String priorStatus = fielPlanFromDB.getStatus();
                handleUpdateFieldPlan(request, fieldPlan, fielPlanFromDB);
                // Only reached once the update has been pushed to the persister — a plan that failed
                // validation above threw and never gets here (best-effort, never throws).
                fieldPlannerAnalyticsService.publishScheduledEvent(request.getRequestInfo(), fieldPlan,
                        fielPlanFromDB, priorStatus);
            }
        } else {
            log.warn("Installation plan not found in database for ID: {}", fieldPlanId);
        }
        log.trace("Exiting processFieldPlanUpdate method");
    }

    private void handleUpdateFieldPlan(FieldPlanRequest request, FieldPlan fieldPlan, FieldPlan fieldPlanFromDB) {
        log.trace("Entering handleUpdateFieldPlan method for installation plan ID: {}", fieldPlan.getId());
        /*
         * Save original values of start date, end date, and additional details
         */
        Long originalStartDate = fieldPlanFromDB.getStartDate();
        Long originalEndDate = fieldPlanFromDB.getEndDate();
        Object originalGeographyDetails = fieldPlanFromDB.getGeographyDetails();
        Object originalActivity = fieldPlanFromDB.getActivities();
        AuditDetails originalAuditDetails = fieldPlanFromDB.getAuditDetails();


        /*
         * Update the fieldPlan with new start date, end date, and additional details
         */
        fieldPlanFromDB.setStartDate(fieldPlan.getStartDate());
        fieldPlanFromDB.setEndDate(fieldPlan.getEndDate());
        fieldPlanFromDB.setGeographyDetails(fieldPlan.getGeographyDetails());
        fieldPlanFromDB.setActivities(fieldPlan.getActivities());
        fieldPlanFromDB.setAuditDetails(fieldPlan.getAuditDetails());

        /*
         * Ensure that no other properties are being updated besides the start and end dates
         */
        if (!isValidCascadingUpdate(fieldPlanFromDB, fieldPlan)) {
            throw new CustomException(
                    "FIELDPLANE_CASCADE_UPDATE_ERROR",
                    "Can only update Installation Plan dates, geographyDetails and additional details if cascade Installation Plan date update true"
            );
        }

        /*
         * Restore original values of start date, end date, and additional details
         */
        fieldPlanFromDB.setStartDate(originalStartDate);
        fieldPlanFromDB.setEndDate(originalEndDate);
        fieldPlanFromDB.setGeographyDetails(mapper.convertValue(originalGeographyDetails, Map.class));
        fieldPlanFromDB.setActivities((List<Map<String, Object>>) originalActivity);
        fieldPlanFromDB.setAuditDetails(originalAuditDetails);

        /*
         * Update lastModifiedTime and lastModifiedBy for the fieldPlan
         */
        fieldPlannerEnrichment.enrichFieldPlanRequestOnUpdate(fieldPlan, fieldPlanFromDB, request.getRequestInfo());

        // If status equals to scheduled, so dont update the installation plan name
        if(StringUtils.equals(fieldPlan.getStatus(), "SCHEDULED")){
            try {
                // Check if INSTALLATION_REVIEWER, one FIELD_SUPERVISOR and one FIELD_STAFF is assigned and if at least one facility is linked to the installation plan
                if (fieldPlan == null) {
                    log.error("Installation Plan is mandatory");
                    throw new CustomException("FIELDPLAN", "Installation Plan is mandatory");
                }
                if (fieldPlan.getId() == null) {
                    log.error("Installation Plan ID is mandatory");
                    throw new CustomException("FIELDPLAN", "Installation Plan ID");
                }

                List<ActivityAssignment> activityAssignmentList = getFieldPlanActivityAssignment(request, fieldPlan);
                if(activityAssignmentList==null || activityAssignmentList.isEmpty()){
                    log.error("Activity Assignment is empty for the installation plan");
                    throw new CustomException("FIELDPLAN", "Activity Assignment is empty for the installation plan");
                }
                // Check if at least one INSTALLATION_REVIEWER, one FIELD_SUPERVISOR and one FIELD_STAFF are already link to installation plan
                if(!hasRequiredUsers(activityAssignmentList)){
                    throw new CustomException("FIELDPLAN", "INSTALLATION_REVIEWER and FIELD_STAFF and FIELD_SUPERVISOR need to be assigned for the installation plan");
                }

                // Emails only assignments not emailed yet (isEmailSent), so re-sending SCHEDULED for an
                // edited plan reaches staff assigned since and nobody twice.
                sendActivityAssignmentEmail(request, activityAssignmentList);

                SearchResponse<FieldPlanFacility> fieldPlanFacilitySearchResponse = getFieldPlanFacilities(request, fieldPlan);
                if(fieldPlanFacilitySearchResponse== null || fieldPlanFacilitySearchResponse.getResponse().isEmpty() || fieldPlanFacilitySearchResponse.getTotalCount()==0){
                    log.error("No facility is linked to the installation plan");
                    throw new CustomException("FIELDPLAN", "No facility is linked to the installation plan");
                }
                // Only facilities without an ActivityFacility yet: on first scheduling that is all of
                // them, on a re-sent SCHEDULED update it is those linked since. Re-creating the rest
                // would break the unique index on facility_activities and fail the whole batch,
                // the new facilities included.
                Map<String, Boolean> liveByFacilityId = fetchActivityFacilityLiveFlags(request.getRequestInfo(), fieldPlan.getId());
                rejectReAddedFacilities(fieldPlanFacilitySearchResponse.getResponse(), liveByFacilityId);
                List<FieldPlanFacility> fieldPlanFacilities = withoutActivityFacility(
                        fieldPlanFacilitySearchResponse.getResponse(), liveByFacilityId.keySet());
                if (!fieldPlanFacilities.isEmpty()){
                    log.info("Creating activity facilities for {} facilities of installation plan {}",
                            fieldPlanFacilities.size(), fieldPlan.getId());
                    List<ActivityFacility> activityFacilities =
                            buildActivityFacilities(request, fieldPlan, fieldPlanFacilities, activityAssignmentList);
                    createFacilityActivity(request.getRequestInfo(), activityFacilities);
                }
            } catch (CustomException e) {
                // Kept as is so its code and message reach the caller; wrapping it showed a bare 500.
                throw e;
            } catch (Exception e) {
                e.printStackTrace();
                throw new RuntimeException(e);
            }
        }

        /*
         * Handle fieldPlan name regeneration if needed (dates changed or activity)
         */
        handleFieldPlanNameUpdate(request, fieldPlan, fieldPlanFromDB);

        /*
         * Check and enrich cascading installation plan dates and push the update to the message broker
         */
        log.debug("Pushing installation plan update to Kafka topic: {}", fieldPlannerConfiguration.getUpdateFieldPlanTopic());
        producer.push(fieldPlannerConfiguration.getUpdateFieldPlanTopic(), request);
    }

    /**
     * Builds one ActivityFacility per (facility, plan activity), carrying the plan's reviewer, field
     * staff and supervisor users and the BOM-bearing additionalDetails - the same for facilities present
     * at the first scheduling and for facilities added to the plan after it.
     */
    private List<ActivityFacility> buildActivityFacilities(FieldPlanRequest request, FieldPlan fieldPlan,
                                                           List<FieldPlanFacility> fieldPlanFacilities,
                                                           List<ActivityAssignment> activityAssignmentList) {
        List<ActivityFacility> activityFacilities = new ArrayList<>();

        // On groupe par role.code et on récupère la liste des ids
        Map<String, List<String>> roleToIds = activityAssignmentList.stream()
                .filter(item -> item.getRole() != null)
                .collect(Collectors.groupingBy(
                        item -> (String) ((Map<String, Object>) item.getRole()).get("code"),
                        Collectors.mapping(item -> (String) item.getAssignedTo(), Collectors.toList())
                ));
        // Fetched once for the whole batch rather than once per facility/component -
        // asset-registry.BrandSchema doesn't change within a single scheduling run.
        Map<String, Map<String, String>> brandCodeByNameByAssetType =
                fetchBrandCodeByNameByAssetType(request.getRequestInfo());
        for (FieldPlanFacility fieldPlanFacility : fieldPlanFacilities) {
            Map<String, Object> additionalDetails = buildActivityFacilityAdditionalDetails(request, fieldPlanFacility, brandCodeByNameByAssetType);
            for (Map<String, Object> activity : fieldPlan.getActivities()) {
                ActivityFacility activityFacility = ActivityFacility.builder()
                        .tenantId("in")
                        .fieldPlanId(fieldPlanFacility.getFieldPlanId())
                        .facilityId(fieldPlanFacility.getFacilityId())
                        .activityId((String) activity.get("code"))
                        .scheduledAt(fieldPlan.getStartDate())
                        .activatedAt(fieldPlan.getStartDate())
                        .reviewerUser(roleToIds.get(INSTALLATION_REVIEWER_ROLE))
                        .fieldStaffUsers(roleToIds.get(FIELD_STAFF_ROLE))
                        .fieldSupervisorUsers(roleToIds.get(FIELD_SUPERVISOR_ROLE))
                        .additionalDetails(additionalDetails)
                        .build();

                activityFacilities.add(activityFacility);
            }
        }
        return activityFacilities;
    }

    /**
     * The linked facilities that have no ActivityFacility on the plan yet, one row per facility - a
     * facility linked twice must still get a single set of ActivityFacilities.
     */
    private static List<FieldPlanFacility> withoutActivityFacility(List<FieldPlanFacility> linkedFacilities,
                                                                  Set<String> facilityIdsWithActivity) {
        Map<String, FieldPlanFacility> missingByFacilityId = new LinkedHashMap<>();
        if (linkedFacilities != null) {
            for (FieldPlanFacility linkedFacility : linkedFacilities) {
                String facilityId = linkedFacility.getFacilityId();
                if (StringUtils.isNotBlank(facilityId) && !facilityIdsWithActivity.contains(facilityId)) {
                    missingByFacilityId.putIfAbsent(facilityId, linkedFacility);
                }
            }
        }
        return new ArrayList<>(missingByFacilityId.values());
    }

    /**
     * Every facility that has an activity facility on the installation plan, mapped to whether any of
     * its rows is still live (not soft-deleted).
     *
     * <p>Deleted rows are included on purpose: the unique index on facility_activities
     * (tenant_id, facility_id, activity_id, field_plan_id) covers them too, so inserting a new row for
     * a facility that only has deleted ones fails - and fails its whole persister batch with it. The
     * search API does not return the deleted flag, so it is asked twice: live rows only, then with
     * deleted ones; a facility only in the second answer has deleted rows alone.
     *
     * <p>Sent with the caller's own RequestInfo. The activity search is scoped to the caller's
     * assignments unless they are a PROJECT_MANAGER or FACILITY_ADMIN - the roles that submit the
     * installation plan wizard - so for any other caller this answer would be incomplete.
     */
    private Map<String, Boolean> fetchActivityFacilityLiveFlags(RequestInfo requestInfo, String fieldPlanId) {
        Set<String> live = searchActivityFacilityIds(requestInfo, fieldPlanId, false);
        Set<String> withDeleted = searchActivityFacilityIds(requestInfo, fieldPlanId, true);
        Map<String, Boolean> liveByFacilityId = new HashMap<>();
        withDeleted.forEach(facilityId -> liveByFacilityId.put(facilityId, live.contains(facilityId)));
        live.forEach(facilityId -> liveByFacilityId.put(facilityId, true));
        return liveByFacilityId;
    }

    /**
     * Facility ids with an activity facility on the plan, from the activity search API. Pages until
     * totalCount instead of stopping on a short page, since the activity service may cap the page
     * below the limit asked for - an incomplete answer would send existing facilities to be created
     * again. Fails rather than returning a partial set.
     */
    private Set<String> searchActivityFacilityIds(RequestInfo requestInfo, String fieldPlanId, boolean includeDeleted) {
        String baseUrl = fieldPlannerConfiguration.getFieldPlanActivityServiceHost() + fieldPlannerConfiguration.getFacilityActivitySearchUrl();
        int limit = fieldPlannerConfiguration.getMaxLimit();

        Map<String, Object> criteria = new HashMap<>();
        criteria.put("tenantId", "in");
        criteria.put("fieldPlanIds", List.of(fieldPlanId));
        Map<String, Object> body = new HashMap<>();
        body.put("RequestInfo", requestInfo);
        body.put("ActivityFacility", criteria);

        Set<String> facilityIds = new HashSet<>();
        int offset = 0;
        while (true) {
            String url = baseUrl + "?tenantId=in&limit=" + limit + "&offset=" + offset + "&includeDeleted=" + includeDeleted;
            JsonNode response = mapper.valueToTree(serviceRequestRepository.fetchResult(new StringBuilder(url), body));
            JsonNode rows = response.path("facility");
            if (!rows.isArray() || rows.isEmpty()) {
                break;
            }
            for (JsonNode row : rows) {
                String facilityId = row.path("activityFacility").path("facilityId").asText(null);
                if (StringUtils.isNotBlank(facilityId)) {
                    facilityIds.add(facilityId);
                }
            }
            offset += rows.size();
            if (offset >= response.path("totalCount").asInt(0)) {
                break;
            }
        }
        return facilityIds;
    }

    /**
     * Refuses a facility linked to the plan again after it was removed from it: its old activity
     * facility row is soft-deleted but still counted by the unique index on facility_activities, so
     * a new one cannot be inserted. Thrown before anything is created, naming the facilities, rather
     * than letting the insert fail the whole batch with no explanation.
     */
    private static void rejectReAddedFacilities(List<FieldPlanFacility> linkedFacilities, Map<String, Boolean> liveByFacilityId) {
        if (linkedFacilities == null) {
            return;
        }
        List<String> reAdded = linkedFacilities.stream()
                .map(FieldPlanFacility::getFacilityId)
                .filter(facilityId -> Boolean.FALSE.equals(liveByFacilityId.get(facilityId)))
                .distinct()
                .toList();
        if (!reAdded.isEmpty()) {
            throw new CustomException("FIELDPLAN_FACILITY_READDED",
                    "These facilities were removed from this installation plan earlier and cannot be added back to it: "
                            + String.join(", ", reAdded) + ". Unlink them again to save the plan.");
        }
    }


    /**
     * Builds the additionalDetails for an ActivityFacility being created on SCHEDULED installation plan
     * update: the matching FieldPlanTemplate's templateData (by fieldPlanId + systemType, the
     * latter read from the FieldPlanFacility's own additionalFields) under key "bom", merged with
     * the FieldPlanFacility's additionalFields themselves (facilityType/systemType/
     * solarSolutionDesignType/totalSystemCapacity, as set at link time).
     */
    private Map<String, Object> buildActivityFacilityAdditionalDetails(
            FieldPlanRequest request, FieldPlanFacility fieldPlanFacility, Map<String, Map<String, String>> brandCodeByNameByAssetType) {
        log.trace("Entering buildActivityFacilityAdditionalDetails method for facility: {}", fieldPlanFacility.getFacilityId());
        Map<String, Object> additionalDetails = new HashMap<>(extractAdditionalFieldsAsMap(fieldPlanFacility.getAdditionalFields()));

        String systemType = (String) additionalDetails.get("systemType");
        String totalSystemCapacity = (String) additionalDetails.get("totalSystemCapacity");
        if (StringUtils.equalsIgnoreCase(totalSystemCapacity, "CUSTOM")) {
            totalSystemCapacity = (String) additionalDetails.get("customTotalSystemCapacity");
        }
        // Rectification sites have their own ICC template for the same systemType/totalSystemCapacity.
        // Stored as a boolean on the ActivityFacility (the FieldPlanFacility holds "Yes"/"No").
        Object rectificationSiteValue = additionalDetails.get("rectificationSite");
        boolean rectificationSite = rectificationSiteValue != null
                && "yes".equalsIgnoreCase(String.valueOf(rectificationSiteValue).trim());
        additionalDetails.put("rectificationSite", rectificationSite);
        if (StringUtils.isNotBlank(systemType)) {
            FieldPlanTemplate template = findFieldPlanTemplate(request, fieldPlanFacility.getFieldPlanId(), systemType,
                    totalSystemCapacity, rectificationSite);
            Map<String, Object> templateData = template != null ? template.getTemplateData() : null;
            if (templateData == null && rectificationSite) {
                // A rectification site may be scheduled without any ICC template -> same BOM keys, every value null
                log.info("No rectification FieldPlanTemplate for fieldPlanId: {}, systemType: {} - using an empty BOM",
                        fieldPlanFacility.getFieldPlanId(), systemType);
                templateData = buildEmptyBomTemplateData(request, fieldPlanFacility.getFieldPlanId(), systemType, totalSystemCapacity);
            }
            if (templateData != null) {
                additionalDetails.put("bom", templateData);
                additionalDetails.put("panel", buildBomComponent(templateData, "solar_module_capacity", "solar_module_make",
                        brandCodeByNameByAssetType.getOrDefault("PANEL", Collections.emptyMap())));
                additionalDetails.put("battery", buildBomComponent(templateData, "solar_battery_capacity", "solar_battery_make",
                        brandCodeByNameByAssetType.getOrDefault("BATTERY", Collections.emptyMap())));
                additionalDetails.put("inverter", buildInverterComponent(templateData,
                        brandCodeByNameByAssetType.getOrDefault("INVERTER", Collections.emptyMap())));
            } else {
                log.warn("No FieldPlanTemplate found for fieldPlanId: {}, systemType: {}", fieldPlanFacility.getFieldPlanId(), systemType);
            }
        } else {
            log.warn("FieldPlanFacility {} has no systemType in additionalFields - skipping BOM template lookup", fieldPlanFacility.getFacilityId());
        }

        log.trace("Exiting buildActivityFacilityAdditionalDetails method");
        return additionalDetails;
    }

    private static final String ICC_BOM_SKELETON_RESOURCE = "icc/bom_skeleton_keys.json";

    // Lazily loaded from ICC_BOM_SKELETON_RESOURCE: systemType -> BOM keys of that system type's ICC format
    private volatile Map<String, List<String>> iccBomSkeletonKeysBySystemType;

    /**
     * Builds a BOM templateData with every key of the facility's ICC format and every value null, for a
     * rectification site scheduled without its own ICC template. Only the keys are ever reused, never the
     * values, taken from (first match wins): the regular template of the same fieldPlan/systemType/capacity,
     * the latest template of the same systemType in any fieldPlan, then the static skeleton resource.
     */
    private Map<String, Object> buildEmptyBomTemplateData(
            FieldPlanRequest request, String fieldPlanId, String systemType, String totalSystemCapacity) {
        Collection<String> keys = null;
        FieldPlanTemplate regularTemplate = findFieldPlanTemplate(request, fieldPlanId, systemType, totalSystemCapacity, false);
        if (regularTemplate != null && regularTemplate.getTemplateData() != null && !regularTemplate.getTemplateData().isEmpty()) {
            keys = regularTemplate.getTemplateData().keySet();
        }
        if (keys == null) {
            FieldPlanTemplate latestTemplate = findLatestTemplateBySystemType(request, systemType);
            if (latestTemplate != null && latestTemplate.getTemplateData() != null && !latestTemplate.getTemplateData().isEmpty()) {
                keys = latestTemplate.getTemplateData().keySet();
            }
        }
        if (keys == null) {
            keys = getIccBomSkeletonKeys(systemType);
        }
        if (keys.isEmpty()) {
            log.warn("No BOM keys found for systemType: {} - empty BOM used for rectification site", systemType);
        }
        Map<String, Object> emptyTemplateData = new LinkedHashMap<>();
        keys.forEach(key -> emptyTemplateData.put(key, null));
        return emptyTemplateData;
    }

    private FieldPlanTemplate findLatestTemplateBySystemType(FieldPlanRequest request, String systemType) {
        try {
            FieldPlanTemplateSearchRequest searchRequest = FieldPlanTemplateSearchRequest.builder()
                    .requestInfo(request.getRequestInfo())
                    .criteria(FieldPlanTemplateSearchCriteria.builder().systemType(List.of(systemType)).build())
                    .build();
            // search results are ordered by last_modified_time DESC
            List<FieldPlanTemplate> templates = fieldPlanTemplateService.search(searchRequest, 1, 0, "in", null);
            return (templates != null && !templates.isEmpty()) ? templates.get(0) : null;
        } catch (Exception e) {
            log.error("Error searching latest installation plan template for systemType: {}", systemType, e);
            return null;
        }
    }

    private List<String> getIccBomSkeletonKeys(String systemType) {
        if (iccBomSkeletonKeysBySystemType == null) {
            synchronized (this) {
                if (iccBomSkeletonKeysBySystemType == null) {
                    iccBomSkeletonKeysBySystemType = loadIccBomSkeletonKeys();
                }
            }
        }
        return iccBomSkeletonKeysBySystemType.getOrDefault(systemType, Collections.emptyList());
    }

    private Map<String, List<String>> loadIccBomSkeletonKeys() {
        Map<String, List<String>> result = new HashMap<>();
        try (InputStream inputStream = new ClassPathResource(ICC_BOM_SKELETON_RESOURCE).getInputStream()) {
            JsonNode root = mapper.readTree(inputStream);
            JsonNode keysByFormat = root.path("keysByFormat");
            root.path("systemTypeToFormat").fields().forEachRemaining(entry -> {
                List<String> keys = new ArrayList<>();
                keysByFormat.path(entry.getValue().asText()).forEach(key -> keys.add(key.asText()));
                result.put(entry.getKey(), keys);
            });
        } catch (Exception e) {
            log.error("Error loading ICC BOM skeleton keys from {}", ICC_BOM_SKELETON_RESOURCE, e);
        }
        return result;
    }

    // The BOM template's "inverter" component is named differently per system type - only one
    // of these key pairs is ever present in a given templateData (each FieldPlanTemplate is
    // generated from exactly one system type's template), so the first pair found wins:
    //   - inverter_*: AC_OFF_GRID and AC_ON_GRID templates
    //   - solar_hybrid_pcu_*: AC_HYBRID template
    //   - solar_charge_controller_*: DC_OFF_GRID template (no dedicated inverter - CCU serves that role)
    private static final List<String[]> INVERTER_KEY_CANDIDATES = List.of(
            new String[]{"inverter_capacity", "inverter_make"},
            new String[]{"solar_on_grid_pcu_inverter_capacity", "solar_on_grid_pcu_inverter_make"},
            new String[]{"solar_hybrid_pcu_capacity", "solar_hybrid_pcu_make"},
            new String[]{"solar_charge_controller_capacity", "solar_charge_controller_make"}
    );

    private Map<String, Object> buildInverterComponent(Map<String, Object> templateData, Map<String, String> inverterBrandCodeByName) {
        for (String[] candidate : INVERTER_KEY_CANDIDATES) {
            if (templateData.containsKey(candidate[0]) || templateData.containsKey(candidate[1])) {
                return buildBomComponent(templateData, candidate[0], candidate[1], inverterBrandCodeByName);
            }
        }
        return buildBomComponent(templateData, INVERTER_KEY_CANDIDATES.get(0)[0], INVERTER_KEY_CANDIDATES.get(0)[1], inverterBrandCodeByName);
    }

    private static final String BRAND_SCHEMA_CODE = "asset-registry.BrandSchema";

    /**
     * Fetches every active brand registered in MDMS asset-registry.BrandSchema, grouped by
     * asset type (PANEL/BATTERY/INVERTER) and indexed by brand name -> brand code (e.g.
     * PANEL: {"Gautam Solar" -> "GAUTAM_SOLAR", "ReNew" -> "RENEW", ...}). Returns an empty map
     * (never throws) if MDMS can't be reached - brandCode then simply comes out null for every
     * component rather than blocking the whole installation plan scheduling run.
     */
    private Map<String, Map<String, String>> fetchBrandCodeByNameByAssetType(RequestInfo requestInfo) {
        Map<String, Map<String, String>> result = new HashMap<>();
        try {
            Map<String, Object> mdmsCriteria = new HashMap<>();
            mdmsCriteria.put("tenantId", "in");
            mdmsCriteria.put("schemaCode", BRAND_SCHEMA_CODE);

            Map<String, Object> payload = new HashMap<>();
            payload.put("RequestInfo", requestInfo);
            payload.put("MdmsCriteria", mdmsCriteria);

            String url = fieldPlannerConfiguration.getMdmsHost() + fieldPlannerConfiguration.getMdmsV2SearchEndpoint();
            Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), payload);
            JsonNode mdmsArray = mapper.valueToTree(response).path("mdms");
            for (JsonNode mdmsEntry : mdmsArray) {
                for (JsonNode brand : mdmsEntry.path("data").path("Brand")) {
                    if (brand.path("active").isBoolean() && !brand.path("active").asBoolean()) {
                        continue;
                    }
                    String assetType = brand.path("asset_type_code").asText(null);
                    String name = brand.path("name").asText(null);
                    String code = brand.path("code").asText(null);
                    if (assetType == null || name == null || code == null) {
                        continue;
                    }
                    result.computeIfAbsent(assetType, k -> new HashMap<>()).put(name, code);
                }
            }
        } catch (Exception e) {
            log.error("Error fetching {} for brand code lookup", BRAND_SCHEMA_CODE, e);
        }
        return result;
    }

    /**
     * Builds a {capacity, brandCode, brandName} component (panel/battery/inverter) from the
     * FieldPlanTemplate's flat templateData: brandCode is looked up from MDMS
     * asset-registry.BrandSchema by brand name (e.g. make "Gautam Solar" -> brandCode
     * "GAUTAM_SOLAR"), not derived from the name text itself - null if the name isn't a
     * registered brand for this asset type (shouldn't happen once /icc-reports' own brand name
     * validation is in place, but this stays defensive for already-stored data predating it).
     */
    private Map<String, Object> buildBomComponent(
            Map<String, Object> templateData, String capacityKey, String makeKey, Map<String, String> brandCodeByName) {
        Object capacity = templateData.get(capacityKey);
        Object make = templateData.get(makeKey);
        Map<String, Object> component = new HashMap<>();
        component.put("capacity", capacity);
        component.put("brandCode", make != null ? brandCodeByName.get(make.toString()) : null);
        component.put("brandName", make);
        return component;
    }

    private Map<String, Object> extractAdditionalFieldsAsMap(AdditionalFields additionalFields) {
        if (additionalFields == null || additionalFields.getFields() == null) {
            return new HashMap<>();
        }
        Map<String, Object> result = new HashMap<>();
        for (Field field : additionalFields.getFields()) {
            if (field.getKey() != null) {
                result.put(field.getKey(), field.getValue());
            }
        }
        return result;
    }

    private FieldPlanTemplate findFieldPlanTemplate(FieldPlanRequest request, String fieldPlanId, String systemType,
                                                    String totalSystemCapacity, boolean rectificationSite) {
        try {
            FieldPlanTemplateSearchCriteria criteria = FieldPlanTemplateSearchCriteria.builder()
                    .fieldPlanId(List.of(fieldPlanId))
                    .systemType(List.of(systemType))
                    .totalCapacity(List.of(totalSystemCapacity))
                    .rectificationSite(rectificationSite)
                    .build();
            FieldPlanTemplateSearchRequest searchRequest = FieldPlanTemplateSearchRequest.builder()
                    .requestInfo(request.getRequestInfo())
                    .criteria(criteria)
                    .build();
            List<FieldPlanTemplate> templates = fieldPlanTemplateService.search(
                    searchRequest,
                    fieldPlannerConfiguration.getMaxLimit(),
                    fieldPlannerConfiguration.getDefaultOffset(),
                    "in",
                    null
            );
            return (templates != null && !templates.isEmpty()) ? templates.get(0) : null;
        } catch (Exception e) {
            log.error("Error searching installation plan template for fieldPlanId: {}, systemType: {}", fieldPlanId, systemType, e);
            return null;
        }
    }

    private boolean isValidCascadingUpdate(FieldPlan fieldPlanFromDB, FieldPlan fieldPlan) {
        log.trace("Entering isValidCascadingUpdate method");
        // Check if only allowed fields are being updated
        boolean isValid = Objects.equals(fieldPlanFromDB.getId(), fieldPlan.getId()) &&
                Objects.equals(fieldPlanFromDB.getTenantId(), fieldPlan.getTenantId()) &&
                isValidGeographyDetailsUpdate(fieldPlanFromDB.getGeographyDetails(), fieldPlan.getGeographyDetails());
        log.debug("Cascading update validation result: {}", isValid);
        log.trace("Exiting isValidCascadingUpdate method");
        // Note: We allow startDate, endDate, name, geographyDetails, activities and auditDetails to be different
        return isValid;
    }

    /**
     * Validates if only allowed fields in additionalDetails are being updated
     * Allowed: geographyDetails (districts, blocks)
     * Read-only: justificationCode field
     */
    private boolean isValidGeographyDetailsUpdate(Object originalGeographyDetails, Object newGeographyDetails) {
        log.trace("Entering isValidGeographyDetailsUpdate method");
        if (originalGeographyDetails == null && newGeographyDetails == null) {
            log.debug("Both geography details are null, validation passed");
            log.trace("Exiting isValidGeographyDetailsUpdate method");
            return true;
        }
        if (originalGeographyDetails == null || newGeographyDetails == null) {
            log.debug("One geography details is null, validation failed");
            log.trace("Exiting isValidGeographyDetailsUpdate method");
            return false;
        }

        try {
            // Convert to JsonNode for easier comparison
            JsonNode originalNode = mapper.valueToTree(originalGeographyDetails);
            JsonNode newNode = mapper.valueToTree(newGeographyDetails);

            // Check if state is unchanged (read-only)
            JsonNode originalState = originalNode.get("state");
            JsonNode newState = newNode.get("state");
            if (!Objects.equals(originalState, newState)) {
                log.warn("State cannot be changed during cascading update");
                log.trace("Exiting isValidGeographyDetailsUpdate method");
                return false;
            }

            log.debug("Geography details update validation passed");
            log.trace("Exiting isValidGeographyDetailsUpdate method");
            return true;

        } catch (Exception e) {
            log.error("Error validating geographyDetails update", e);
            log.trace("Exiting isValidGeographyDetailsUpdate method");
            return false;
        }
    }

    private FieldPlan findFieldPlanById(String fieldPlanId, List<FieldPlan> fieldPlansFromDB) {
        log.trace("Entering findFieldPlanById method for installation plan ID: {}", fieldPlanId);
        FieldPlan result = fieldPlansFromDB.stream()
                .filter(p -> fieldPlanId.equals(String.valueOf(p.getId())))
                .findFirst()
                .orElse(null);
        if (result != null) {
            log.debug("Installation plan found for ID: {}", fieldPlanId);
        } else {
            log.debug("Installation plan not found for ID: {}", fieldPlanId);
        }
        log.trace("Exiting findFieldPlanById method");
        return result;
    }

    public List<ActivityAssignment> getFieldPlanActivityAssignment(FieldPlanRequest request, FieldPlan fieldPlan) {
        log.trace("Entering getFieldPlanActivityAssignment method for installation plan ID: {}", fieldPlan.getId());
        log.debug("Fetching activity assignments for installation plan: {}", fieldPlan.getId());
        String fieldPlanId = fieldPlan.getId();
        ActivityAssignmentSearchCriteria criteria = ActivityAssignmentSearchCriteria.builder().fieldPlanId(List.of(fieldPlanId)).tenantId(fieldPlan.getTenantId()).build();
        ActivityAssignmentSearchRequest assignmentSearchRequest = ActivityAssignmentSearchRequest.builder().criteria(criteria).requestInfo(request.getRequestInfo()).build();
        String url = fieldPlannerConfiguration.getFieldPlanActivityServiceHost() + fieldPlannerConfiguration.getFieldPlanActivitySearchUrl()+ "?tenantId="+fieldPlan.getTenantId()+"&offset=0&limit=100";
        log.debug("Calling activity assignment service at URL: {}", url);
        Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), assignmentSearchRequest);
        ActivityAssignmentResponse activityAssignmentList = mapper.convertValue(response, ActivityAssignmentResponse.class);
        if(activityAssignmentList != null && activityAssignmentList.getActivityAssignment() !=null){
            log.debug("Found {} activity assignments", activityAssignmentList.getActivityAssignment().size());
            log.trace("Exiting getFieldPlanActivityAssignment method");
            return activityAssignmentList.getActivityAssignment();
        }
        log.warn("No activity assignments found for installation plan: {}", fieldPlanId);
        log.trace("Exiting getFieldPlanActivityAssignment method");
        return null;
    }

    public List<ActivityAssignment> updateFieldPlanActivityAssignment(FieldPlanRequest request, List<ActivityAssignment> activityAssignmentList) {
        log.trace("Entering updateFieldPlanActivityAssignment method");
        log.info("Updating {} activity assignments", activityAssignmentList.size());
        ActivityAssignmentBulkRequest activityAssignmentBulkRequest = ActivityAssignmentBulkRequest.builder()
                .requestInfo(request.getRequestInfo())
                .activityAssignments(activityAssignmentList)
                .build();
        String tenantId = activityAssignmentList.get(0).getTenantId();
        String url = fieldPlannerConfiguration.getFieldPlanActivityServiceHost() + fieldPlannerConfiguration.getFieldPlanActivityUpdateUrl()+ "?tenantId="+tenantId+"&offset=0&limit=100";
        log.debug("Calling activity assignment update service at URL: {}", url);
        Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), activityAssignmentBulkRequest);
        ActivityAssignmentResponse assignmentResponse = mapper.convertValue(response, ActivityAssignmentResponse.class);
        if(assignmentResponse != null && assignmentResponse.getActivityAssignment() !=null){
            log.info("Successfully updated {} activity assignments", assignmentResponse.getActivityAssignment().size());
            log.trace("Exiting updateFieldPlanActivityAssignment method");
            return assignmentResponse.getActivityAssignment();
        }
        log.warn("Activity assignment update returned null or empty response");
        log.trace("Exiting updateFieldPlanActivityAssignment method");
        return null;
    }

    public void createFacilityActivity(RequestInfo requestInfo, List<ActivityFacility> activityFacilities) {
        log.trace("Entering createFacilityActivity method");
        log.info("Creating facility activities, count: {}", activityFacilities.size());

        String url = fieldPlannerConfiguration.getFieldPlanActivityServiceHost() + fieldPlannerConfiguration.getFacilityActivityCreateUrl();
        int batchSize = fieldPlannerConfiguration.getFacilityActivityCreateBatchSize();

        for (int fromIndex = 0; fromIndex < activityFacilities.size(); fromIndex += batchSize) {
            int toIndex = Math.min(fromIndex + batchSize, activityFacilities.size());
            List<ActivityFacility> batch = activityFacilities.subList(fromIndex, toIndex);
            ActivityFacilityBulkRequest request = ActivityFacilityBulkRequest.builder().activityFacilities(batch).requestInfo(requestInfo).build();
            log.debug("Calling facility activity service at URL: {} with batch of {}", url, batch.size());

            Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), request);
            ActivityFacilityResponse activityFacilityResponse = mapper.convertValue(response, ActivityFacilityResponse.class);
        }

        log.info("Successfully created {} facility activities", activityFacilities.size());
        log.trace("Exiting createFacilityActivity method");
    }

    public boolean hasRequiredUsers(List<ActivityAssignment> activityAssignmentList) {
        log.trace("Entering hasRequiredUsers method");
        log.debug("Checking for required users in {} activity assignments", activityAssignmentList.size());
        boolean hasFieldStaff = false;
        boolean hasFieldSupervisor = false;
        boolean hasReviewer = false;

        for (ActivityAssignment assignment : activityAssignmentList) {
            Map<String, Object> roleMap = assignment.getRole();
            if (FIELD_STAFF_ROLE.equalsIgnoreCase((String) roleMap.get("code"))) {
                hasFieldStaff = true;
            }
            if (FIELD_SUPERVISOR_ROLE.equalsIgnoreCase((String) roleMap.get("code"))) {
                hasFieldSupervisor = true;
            }
            if (INSTALLATION_REVIEWER_ROLE.equalsIgnoreCase((String) roleMap.get("code"))) {
                hasReviewer = true;
            }
            if (hasFieldStaff && hasFieldSupervisor && hasReviewer) {
                log.debug("All required users found: fieldStaff={}, fieldSupervisor={}, reviewer={}", hasFieldStaff, hasFieldSupervisor, hasReviewer);
                log.trace("Exiting hasRequiredUsers method");
                return true;
            }
        }

        log.warn("Required users not found: fieldStaff={}, fieldSupervisor={}, reviewer={}", hasFieldStaff, hasFieldSupervisor, hasReviewer);
        log.trace("Exiting hasRequiredUsers method");
        return false;
    }

    /**
     * Gets all facilities currently linked to a project
     */
    private List<FieldPlanFacility> getFacilitiesLinkedToFacility(String fieldPlanId, String tenantId, RequestInfo requestInfo) {
        log.trace("Entering getFacilitiesLinkedToFacility method for installation plan ID: {}", fieldPlanId);
        log.debug("Fetching facilities linked to installation plan: {}", fieldPlanId);
        try {
            List<String> fieldPlanIds = new ArrayList<>();
            fieldPlanIds.add(fieldPlanId);

            FieldPlanFacilitySearch projectFacilitySearch = FieldPlanFacilitySearch.builder()
                    .facility_id(fieldPlanIds)
                    .facility_id(null)
                    .build();

            FieldPlanFacilitySearchRequest projectFacilitySearchRequest = FieldPlanFacilitySearchRequest.builder()
                    .criteria(projectFacilitySearch)
                    .requestInfo(requestInfo)
                    .build();

            SearchResponse<FieldPlanFacility> searchResponse = facilityService.search(
                    projectFacilitySearchRequest,
                    1000, // Large limit to get all facilities
                    0,
                    tenantId,
                    null,
                    false
            );

            List<FieldPlanFacility> result = (searchResponse != null && searchResponse.getResponse() != null)
                    ? searchResponse.getResponse()
                    : new ArrayList<>();
            log.debug("Found {} facilities linked to installation plan: {}", result.size(), fieldPlanId);
            log.trace("Exiting getFacilitiesLinkedToFacility method");
            return result;

        } catch (Exception e) {
            log.error("Error getting facilities linked to project: {}", fieldPlanId, e);
            log.trace("Exiting getFacilitiesLinkedToFacility method");
            return new ArrayList<>();
        }
    }

    /**
     * Fetches every FieldPlanFacility linked to the field plan, paginating past
     * fieldPlannerConfiguration.getMaxLimit() rather than returning a single capped page - a field
     * plan with more linked facilities than that limit (e.g. 210 facilities vs a limit of 200)
     * would otherwise silently lose the remainder: handleUpdateFieldPlan builds one ActivityFacility
     * per row returned here, so a truncated page means the missing facilities never get scheduled.
     */
    public SearchResponse<FieldPlanFacility> getFieldPlanFacilities(FieldPlanRequest request, FieldPlan fieldPlan) throws Exception {
        log.trace("Entering getFieldPlanFacilities method for installation plan ID: {}", fieldPlan.getId());
        log.debug("Fetching installation plan facilities for installation plan: {}", fieldPlan.getId());
        List<String> listFieldPlanId = new ArrayList<>();
        listFieldPlanId.add(fieldPlan.getId());
        FieldPlanFacilitySearch criteria = FieldPlanFacilitySearch.builder().field_plan_id(listFieldPlanId).build();
        FieldPlanFacilitySearchRequest searchRequest = FieldPlanFacilitySearchRequest.builder().requestInfo(request.getRequestInfo()).criteria(criteria).build();
        String tenantId = request.getFieldPlans().get(0).getTenantId();
        int pageSize = fieldPlannerConfiguration.getMaxLimit();

        List<FieldPlanFacility> allFacilities = new ArrayList<>();
        long totalCount = 0;
        int offset = 0;
        while (true) {
            SearchResponse<FieldPlanFacility> page = facilityService.search(searchRequest, pageSize, offset, tenantId, null, false);
            if (page == null || page.getResponse() == null || page.getResponse().isEmpty()) {
                break;
            }
            allFacilities.addAll(page.getResponse());
            totalCount = page.getTotalCount();
            offset += page.getResponse().size();
            if (allFacilities.size() >= totalCount) {
                break;
            }
        }

        return SearchResponse.<FieldPlanFacility>builder()
                .response(allFacilities)
                .totalCount(totalCount)
                .build();
    }

    /**
     * Handles facility unlinking when geography details (boundary codes) are changed
     * Only processes unlinking when geographyDetails is explicitly present in the request
     * Only allows unlinking for Draft projects (status = null)
     */
    private void handleFacilityUnlinkingOnGeographyChange(FieldPlanRequest request, FieldPlan fieldPlan, FieldPlan fieldPlanFromDB) {
        log.trace("Entering handleFacilityUnlinkingOnGeographyChange method for installation plan ID: {}", fieldPlan.getId());
        try {
            // Guard: Only process unlinking if geographyDetails is explicitly present in the request
            if (fieldPlan.getGeographyDetails() == null) {
                log.debug("No geographyDetails in request for installation plan: {} - skipping facility unlinking", fieldPlan.getId());
                return;
            }

            // STATUS CHECK: Only allow facility unlinking for Draft installation plan (status = null or missing)
            String fieldPlanStatus = fieldPlan.getStatus();
            if (!fieldPlanStatus.equals(DRAFT_STATUS)) {
                log.info("Installation Plan {} has status '{}' - facility unlinking not allowed. Only Draft installation plans (status=DRAFT) can unlink facilities.",
                        fieldPlan.getId(), fieldPlanStatus);
                return;
            }
            // Extract boundary codes from old and new geography details
            Set<String> oldBoundaryCodes = extractBoundaryCodesFromGeographyDetails(fieldPlanFromDB.getGeographyDetails());
            Set<String> newBoundaryCodes = extractBoundaryCodesFromGeographyDetails(fieldPlan.getGeographyDetails());

            // Check if boundary codes have changed
            if (!oldBoundaryCodes.equals(newBoundaryCodes)) {
                log.info("Geography details changed for installation plan: {}. Old boundaries: {}, New boundaries: {}",
                        fieldPlan.getId(), oldBoundaryCodes, newBoundaryCodes);

                // Unlink facilities that are no longer associated with the new boundary codes
                unlinkFieldplanFacilities(fieldPlan.getId(), fieldPlan.getTenantId(), request.getRequestInfo(), newBoundaryCodes);
            } else {
                log.debug("Geography details unchanged for project: {} - no facility unlinking needed", fieldPlan.getId());
            }
        } catch (Exception e) {
            log.error("Error handling facility unlinking for project: {}", fieldPlan.getId(), e);
            // Don't throw exception - continue with update even if facility unlinking fails
        }
        log.trace("Exiting handleFacilityUnlinkingOnGeographyChange method");
    }

    /**
     * Extracts boundary codes from geography details in additional details
     */
    private Set<String> extractBoundaryCodesFromGeographyDetails(Object geographyDetails) {
        log.trace("Entering extractBoundaryCodesFromGeographyDetails method");
        Set<String> boundaryCodes = new HashSet<>();

        if (geographyDetails == null) {
            log.debug("Geography details is null, returning empty set");
            log.trace("Exiting extractBoundaryCodesFromGeographyDetails method");
            return boundaryCodes;
        }

        try {
            JsonNode geographyDetailsNode = mapper.valueToTree(geographyDetails);
            log.debug("Extracting boundary codes from geography details");
            if (geographyDetailsNode != null) {
                // Extract boundary codes from blocks
                JsonNode blocks = geographyDetailsNode.get("blocks");
                if (blocks != null && blocks.isArray()) {
                    for (JsonNode block : blocks) {
                        JsonNode code = block.get("code");
                        if (code != null && !code.isNull()) {
                            boundaryCodes.add(code.asText());
                        }
                    }
                }
            }
            log.debug("Extracted {} boundary codes", boundaryCodes.size());
        } catch (Exception e) {
            log.error("Error extracting boundary codes from geography details", e);
        }

        log.trace("Exiting extractBoundaryCodesFromGeographyDetails method");
        return boundaryCodes;
    }

    /**
     * Unlinks facilities that are no longer associated with the installation plan's new boundary codes
     */
    private void unlinkFieldplanFacilities(String fieldPlanId, String tenantId, RequestInfo requestInfo, Set<String> newBoundaryCodes) {
        log.trace("Entering unlinkFieldplanFacilities method for installation plan ID: {}", fieldPlanId);
        try {
            log.info("Starting selective facility unlinking for installation plan: {} with new boundary codes: {}", fieldPlanId, newBoundaryCodes);

            // Step 1: Get all facilities currently linked to the installation plan
            List<FieldPlanFacility> linkedFieldPlanFacilities = getFacilitiesLinkedToFacility(fieldPlanId, tenantId, requestInfo);

            if (linkedFieldPlanFacilities.isEmpty()) {
                log.info("No facilities currently linked to installation plan: {}", fieldPlanId);
                return;
            }

            // Step 2: Get all facilities associated with the new boundary codes
            Set<String> facilitiesInNewBoundaries = getFacilitiesByBoundaryCodes(newBoundaryCodes, tenantId, requestInfo);

            // Defensive guard: if boundaries are non-empty but lookup yielded zero, skip unlink to avoid data loss
            if (!newBoundaryCodes.isEmpty() && facilitiesInNewBoundaries.isEmpty()) {
                log.warn("Facility lookup returned 0 results for non-empty boundaries {}. Skipping unlink to avoid accidental data loss for installation plan: {}",
                        newBoundaryCodes, fieldPlanId);
                return;
            }

            // Step 3: Find facilities to unlink (linked to installation plan but not in new boundary codes)
            List<FieldPlanFacility> facilitiesToUnlink = linkedFieldPlanFacilities.stream()
                    .filter(projectFacility -> !facilitiesInNewBoundaries.contains(projectFacility.getFacilityId()))
                    .collect(Collectors.toList());

            if (facilitiesToUnlink.isEmpty()) {
                log.info("No facilities need to be unlinked for installation plan: {}", fieldPlanId);
                return;
            }

            log.info("Found {} facilities to unlink out of {} linked facilities for installation plan: {}",
                    facilitiesToUnlink.size(), linkedFieldPlanFacilities.size(), fieldPlanId);

            // Step 4: Set isDeleted = true for the identified facilities using update API
            List<FieldPlanFacility> facilitiesToUpdate = facilitiesToUnlink.stream()
                    .map(fieldplanFacility -> {
                        // Create a copy with isDeleted = true
                        return FieldPlanFacility.builder()
                                .id(fieldplanFacility.getId())
                                .fieldPlanId(fieldplanFacility.getFieldPlanId())
                                .facilityId(fieldplanFacility.getFacilityId())
                                .tenantId(fieldplanFacility.getTenantId())
                                .isDeleted(true) // Set isDeleted = true
                                .rowVersion(fieldplanFacility.getRowVersion())
                                .auditDetails(fieldplanFacility.getAuditDetails())
                                .build();
                    })
                    .collect(Collectors.toList());

            // Use update API to set isDeleted = true
            FieldPlanFacilityBulkRequest updateRequest = FieldPlanFacilityBulkRequest.builder()
                    .requestInfo(requestInfo)
                    .fieldPlanFacilities(facilitiesToUpdate)
                    .build();

            facilityService.unassignBulk(updateRequest, true);

            log.info("Successfully unlinked {} facilities for project: {} by setting isDeleted=true", facilitiesToUpdate.size(), fieldPlanId);

        } catch (Exception e) {
            log.error("Error unlinking facilities for project: {}", fieldPlanId, e);
            throw new CustomException("FACILITY_UNLINKING_FAILED",
                    "Failed to unlink facilities for project: " + fieldPlanId + ". Error: " + e.getMessage());
        }
    }

    /**
     * Gets all facility IDs associated with the given boundary codes
     */
    private Set<String> getFacilitiesByBoundaryCodes(Set<String> boundaryCodes, String tenantId, RequestInfo requestInfo) {
        log.trace("Entering getFacilitiesByBoundaryCodes method");
        log.debug("Getting facilities for {} boundary codes", boundaryCodes.size());
        Set<String> facilityIds = new HashSet<>();

        if (boundaryCodes.isEmpty()) {
            log.debug("Boundary codes set is empty, returning empty set");
            log.trace("Exiting getFacilitiesByBoundaryCodes method");
            return facilityIds;
        }

        try {
            // Search facilities by boundary codes
            for (String boundaryCode : boundaryCodes) {
                log.debug("Searching facilities for boundary code: {}", boundaryCode);
                Set<String> facilitiesForBoundary = facilityService.searchFacilitiesByBoundaryCode(boundaryCode, tenantId, requestInfo);
                facilityIds.addAll(facilitiesForBoundary);
            }

            log.info("Found {} unique facilities across {} boundary codes", facilityIds.size(), boundaryCodes.size());

        } catch (Exception e) {
            log.error("Error getting facilities by boundary codes: {}", boundaryCodes, e);
        }

        log.trace("Exiting getFacilitiesByBoundaryCodes method");
        return facilityIds;
    }

    private void sendActivityAssignmentEmail(FieldPlanRequest request, List<ActivityAssignment> activityAssignmentList){
        log.trace("Entering sendActivityAssignmentEmail method");
        log.info("Sending activity assignment emails, count: {}", activityAssignmentList.size());

        for (ActivityAssignment activityAssignment : activityAssignmentList) {
            log.trace("Processing activity assignment for user: {}", activityAssignment.getAssignedTo());
            if(activityAssignment.getAssignedTo() !=null && !activityAssignment.getAssignedTo().isEmpty() && !activityAssignment.getIsEmailSent()){
                Employee employee =  getUserById(request, activityAssignment.getAssignedTo());
                List<FieldPlan> fieldPlans = searchFieldPlan(
                        getSearchFieldPlanRequest(request.getFieldPlans(), request.getRequestInfo()),
                        fieldPlannerConfiguration.getMaxLimit(), fieldPlannerConfiguration.getDefaultOffset(),
                        request.getFieldPlans().get(0).getTenantId(), false, null, null, null);
                if(employee != null && fieldPlans != null && !fieldPlans.isEmpty()){
                    FieldPlan existingFieldPlan = fieldPlans.get(0);
                    String emailId = employee.getUser().getEmailId();
                    String username = employee.getUser().getUserName();
                    String subject = fieldPlannerConfiguration.getActivityEmailSubject();
                    String body = fieldPlanServiceUtil.replaceActivityAssignmentEmailBody((String)activityAssignment.getRole().get("name"), existingFieldPlan.getName(),
                            username,fieldPlannerConfiguration.getDefaultUserPassword(),fieldPlannerConfiguration.getActivityEmailBody());
                    fieldPlanServiceUtil.sendEmailViaKafka(emailId, subject, body, "in");
                    activityAssignment.setIsEmailSent(true);
                }
            }
        }

        updateFieldPlanActivityAssignment(request, activityAssignmentList);
        log.info("Activity assignment emails processed successfully");
        log.trace("Exiting sendActivityAssignmentEmail method");
    }

    public Employee getUserById(Object request, String userId) {
        log.trace("Entering getUserById method for user ID: {}", userId);
        log.debug("Fetching employee details from HRMS service");

        String url = fieldPlannerConfiguration.getHrmsHost() + fieldPlannerConfiguration.getHrmsSearchUrl()+ "?tenantId=in&uuids="+userId;
        Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), request);

        EmployeeResponse employeeResponse = mapper.convertValue(response, EmployeeResponse.class);
        if (employeeResponse == null || employeeResponse.getEmployees() == null || employeeResponse.getEmployees().isEmpty()) {
            log.error("Employee not found with ID: {}", userId);
            throw new CustomException("EMPLOYEE_NOT_FOUND", "Employee not found with ID: " + userId);
        }
        log.debug("Successfully retrieved employee details for user ID: {}", userId);
        log.trace("Exiting getUserById method");
        return employeeResponse.getEmployees().get(0);
    }

    // Output India_AndamanandNicobarIslands: → AN, India_Telangana → TE, India_Assam_Biswanath → AB
    public static String boundaryCodeToCode(String input) {
        if (input == null || input.isBlank()) {
            return "";
        }

        // Nettoyage
        String cleaned = input.trim();

        // Supprimer "India_" si présent
        if (cleaned.startsWith("India_")) {
            cleaned = cleaned.substring("India_".length());
        }

        // Supprimer ":" et tout ce qui suit
        int colonIndex = cleaned.indexOf(":");
        if (colonIndex >= 0) {
            cleaned = cleaned.substring(0, colonIndex);
        }

        // Enlever underscores
        cleaned = cleaned.replace("_", "");

        // Split CamelCase
        String[] words = cleaned.split("(?=[A-Z])");

        // Construire le code
        StringBuilder code = new StringBuilder();

        if (words.length >= 2) {
            code.append(Character.toUpperCase(words[0].charAt(0)));
            code.append(Character.toUpperCase(words[1].charAt(0)));
        } else if (words.length == 1 && words[0].length() >= 2) {
            code.append(Character.toUpperCase(words[0].charAt(0)));
            code.append(Character.toUpperCase(words[0].charAt(1)));
        } else if (words.length == 1) {
            code.append(Character.toUpperCase(words[0].charAt(0)));
        }

        return code.toString();
    }

}
