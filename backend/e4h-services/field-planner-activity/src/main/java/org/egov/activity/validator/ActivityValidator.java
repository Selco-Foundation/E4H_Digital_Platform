package org.egov.activity.validator;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.service.ServiceRequestRepository;
import org.egov.activity.web.models.*;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.http.client.ServiceRequestClient;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.util.MDMSUtils;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;
import org.springframework.util.CollectionUtils;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.*;

import static org.egov.activity.util.ActivityConstants.*;
import org.egov.activity.util.SystemRequestInfo;

@Component
@Slf4j
public class ActivityValidator {

    @Autowired
    ActivityFacilityRepository activityFacilityRepository;

    @Autowired
    private final ServiceRequestClient serviceRequestRepository;

    private ServiceRequestRepository serviceRequest;

    private final ActivityConfiguration activityConfiguration;

    public static final String START_DATE_SHOULD_BE_LESS_THAN_END_DATE = "Start date should be less than end date";
    public static final String IS_NOT_PRESENT_IN_MDMS = " is not present in MDMS";
    public static final String TENANT_ID_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY = "Tenant ID is mandatory in Activity request body";
    public static final String ACTIVITIES_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY = "Activity are mandatory in Activity request body";
    public static final String DOES_NOT_EXISTS_FOR_THE_FIELDPLAN = " that you are trying to update does not exists for the Installation Plan ";
    @Autowired
    MDMSUtils mdmsUtils;

    @Autowired
    ActivityConfiguration config;

    @Autowired
    @Qualifier("objectMapper")
    ObjectMapper mapper;

    public ActivityValidator(ServiceRequestClient serviceRequestRepository, ActivityConfiguration activityConfiguration, ServiceRequestRepository serviceRequest){
        this.serviceRequestRepository = serviceRequestRepository;
        this.activityConfiguration = activityConfiguration;
        this.serviceRequest = serviceRequest;
    }

    public void validateCreateActivityAssignmentRequest(ActivityAssignmentBulkRequest request) {
        Map<String, String> errorMap = new HashMap<>();
        RequestInfo requestInfo = request.getRequestInfo();

        //Verify if RequestInfo and UserInfo is present
        validateRequestInfo(requestInfo);
        //Verify if ActivityAssignment request and mandatory fields are present
        validateActivityAssignmentRequest(request);

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    public void validateUpdateActivityAssignment(ActivityAssignmentBulkRequest request) {
        Map<String, String> errorMap = new HashMap<>();
        RequestInfo requestInfo = request.getRequestInfo();

        //Verify if RequestInfo and UserInfo is present
        validateRequestInfo(requestInfo);
        //Verify if ActivityAssignment request and mandatory fields are present
        validateUpdateActivityAssignmentRequest(request);

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    public void validateDeleteActivityAssignmentRequest(ActivityAssignmentBulkRequest request) {
        Map<String, String> errorMap = new HashMap<>();
        RequestInfo requestInfo = request.getRequestInfo();

        //Verify if RequestInfo and UserInfo is present
        validateRequestInfo(requestInfo);
        //Verify if ActivityAssignment request and mandatory fields are present
        validateUnassignActivityAssignmentRequest(request);

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    public void validateCreateActivityFacilityRequest(ActivityFacilityBulkRequest request) {
        Map<String, String> errorMap = new HashMap<>();
        RequestInfo requestInfo = request.getRequestInfo();

        //Verify if RequestInfo and UserInfo is present
        validateRequestInfo(requestInfo);
        //Verify if ActivityAssignment request and mandatory fields are present
        validateActivityFacilityRequest(request);

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    private void validateActivityAssignmentRequest(ActivityAssignmentBulkRequest request) {
        Map<String, String> errorMap = new HashMap<>();

        if (request.getActivityAssignments() == null || request.getActivityAssignments().size() == 0) {
            log.error("Installation Plans list is empty. Installation Plans is mandatory");
            throw new CustomException("FIELDPLAN", "Installation Plans are mandatory");
        }

        validateConsistentPocNumbers(request.getActivityAssignments());

        for (ActivityAssignment activityAssignment : request.getActivityAssignments()) {
            if (activityAssignment.getFieldPlanId() == null) {
                log.error("Installation Plan ID is mandatory in Installation Plans");
                throw new CustomException("FieldPlan", "Project ID is mandatory");
            }
            if (StringUtils.isBlank(activityAssignment.getTenantId())) {
                log.error(TENANT_ID_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY);
                errorMap.put("TENANT_ID", "Tenant ID is mandatory");
            }
            // Get existing project with projectID from project service
            FieldPlan existingFieldPlan = getFieldPlanById(request.getRequestInfo(), activityAssignment.getFieldPlanId(), activityAssignment.getTenantId());
            if (existingFieldPlan == null) {
                log.error("Installation Plan ID do not exist");
                throw new CustomException("FieldPlan", "Installation Plan ID do not exist");
            }
//             Check if installation plan dates are within project dates
            isActivityAsignmentWithinFieldPlan(existingFieldPlan, activityAssignment, errorMap);

            if (activityAssignment == null) {
                log.error("Activity Assignment is mandatory in Activities");
                throw new CustomException("Activity", "Activity is mandatory");
            }
            if (activityAssignment.getActivityId() == null) {
                log.error(ACTIVITIES_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY);
                errorMap.put("ACTIVITIES", "Activity is mandatory");
            }
            // Get existing project with projectID from project service
            ActivitySearchCriteria criteria = ActivitySearchCriteria.builder().code(List.of(activityAssignment.getActivityId())).build();
            Activity existingActivity = activityFacilityRepository.getActivityObject(criteria);
            if (existingActivity == null) {
                log.error("Activity code do not exist");
                throw new CustomException("Activity", "Activity code do not exist");
            }

            if ((activityAssignment.getStartDate() != null && activityAssignment.getEndDate() != null && activityAssignment.getEndDate() != 0) && (activityAssignment.getStartDate().compareTo(activityAssignment.getEndDate()) > 0)) {
                log.error(START_DATE_SHOULD_BE_LESS_THAN_END_DATE);
                errorMap.put("INVALID_DATE_ERROR", START_DATE_SHOULD_BE_LESS_THAN_END_DATE);
            }
            if (activityAssignment.getStartDate() != null && activityAssignment.getEndDate() != null && activityAssignment.getEndDate() != 0
                    && activityAssignment.getEndDate().compareTo(Instant.ofEpochMilli(activityAssignment.getStartDate()).plus(Duration.ofDays(1)).toEpochMilli()) < 0) {
                log.error("Start date and end date difference should at least be 1 day.");
                errorMap.put("INVALID_DATE", "Start date and end date difference should at least be 1 day.");
            }
        }

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    private void validateConsistentPocNumbers(List<ActivityAssignment> activityAssignments) {
        if (CollectionUtils.isEmpty(activityAssignments) || activityAssignments.size() <= 1) {
            return;
        }
        // Installation plan: pocNumber is a shared purchase order (PUR-ORD-...).
        // Assessment: pocNumber is each assessor's mobile — may differ per role.
        if (activityAssignments.stream().allMatch(ActivityValidator::isAssessmentAssignment)) {
            return;
        }
        String firstPocNumber = activityAssignments.get(0).getPocNumber();
        boolean allSame = activityAssignments.stream()
                .allMatch(assignment -> Objects.equals(firstPocNumber, assignment.getPocNumber()));
        if (!allSame) {
            log.error("All ActivityAssignment pocNumber values must be identical in the request");
            throw new CustomException("POC_NUMBER", "All PO number values must be identical");
        }
    }

    private static boolean isAssessmentAssignment(ActivityAssignment assignment) {
        return "ASSESSMENT".equalsIgnoreCase(assignment.getActivityCode())
                || "ASSESSMENT".equalsIgnoreCase(assignment.getActivityId());
    }

    private void validateUpdateActivityAssignmentRequest(ActivityAssignmentBulkRequest request) {
        Map<String, String> errorMap = new HashMap<>();

        if (request.getActivityAssignments() == null || request.getActivityAssignments().size() == 0) {
            log.error("Installation Plans list is empty. Installation Plans is mandatory");
            throw new CustomException("FIELDPLAN", "Installation Plans are mandatory");
        }

        validateConsistentPocNumbers(request.getActivityAssignments());

        for (ActivityAssignment activityAssignment : request.getActivityAssignments()) {
            if (activityAssignment.getFieldPlanId() == null) {
                log.error("Installation Plan ID is mandatory in Installation Plans");
                throw new CustomException("FieldPlan", "Project ID is mandatory");
            }
            if (StringUtils.isBlank(activityAssignment.getTenantId())) {
                log.error(TENANT_ID_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY);
                errorMap.put("TENANT_ID", "Tenant ID is mandatory");
            }
            // Get existing project with projectID from project service
            FieldPlan existingFieldPlan = getFieldPlanById(request.getRequestInfo(), activityAssignment.getFieldPlanId(), activityAssignment.getTenantId());
            if (existingFieldPlan == null) {
                log.error("Installation Plan ID do not exist");
                throw new CustomException("FieldPlan", "Project ID do not exist");
            }
//             Check if installation plan dates are within project dates
            isActivityAsignmentWithinFieldPlan(existingFieldPlan, activityAssignment, errorMap);

            if (activityAssignment == null) {
                log.error("Activity Assignment is mandatory in Activities");
                throw new CustomException("Activity", "Activity is mandatory");
            }
            if (activityAssignment.getActivityId() == null) {
                log.error(ACTIVITIES_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY);
                errorMap.put("ACTIVITIES", "Activity is mandatory");
            }
            // Get existing project with projectID from project service
            ActivitySearchCriteria criteria = ActivitySearchCriteria.builder().ids(List.of(activityAssignment.getActivityId())).build();
            Activity existingActivity = activityFacilityRepository.getActivityObject(criteria);
            if (existingActivity == null) {
                log.error("Activity code do not exist");
                throw new CustomException("Activity", "Activity code do not exist");
            }

            if ((activityAssignment.getStartDate() != null && activityAssignment.getEndDate() != null && activityAssignment.getEndDate() != 0) && (activityAssignment.getStartDate().compareTo(activityAssignment.getEndDate()) > 0)) {
                log.error(START_DATE_SHOULD_BE_LESS_THAN_END_DATE);
                errorMap.put("INVALID_DATE_ERROR", START_DATE_SHOULD_BE_LESS_THAN_END_DATE);
            }
            if (activityAssignment.getStartDate() != null && activityAssignment.getEndDate() != null && activityAssignment.getEndDate() != 0
                    && activityAssignment.getEndDate().compareTo(Instant.ofEpochMilli(activityAssignment.getStartDate()).plus(Duration.ofDays(1)).toEpochMilli()) < 0) {
                log.error("Start date and end date difference should at least be 1 day.");
                errorMap.put("INVALID_DATE", "Start date and end date difference should at least be 1 day.");
            }
        }

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    private void validateUnassignActivityAssignmentRequest(ActivityAssignmentBulkRequest request) {
        Map<String, String> errorMap = new HashMap<>();

        if (request.getActivityAssignments() == null || request.getActivityAssignments().size() == 0) {
            log.error("Installation Plans list is empty. Installation Plans is mandatory");
            throw new CustomException("FIELDPLAN", "Installation Plans are mandatory");
        }

        for (ActivityAssignment activityAssignment : request.getActivityAssignments()) {
            if (activityAssignment.getFieldPlanId() == null) {
                log.error("Installation Plan ID is mandatory in Installation Plans");
                throw new CustomException("FieldPlan", "Project ID is mandatory");
            }
            // Get existing project with projectID from project service
            FieldPlan existingFieldPlan = getFieldPlanById(request.getRequestInfo(), activityAssignment.getFieldPlanId(), activityAssignment.getTenantId());
            if (existingFieldPlan == null) {
                log.error("Installation Plan ID do not exist");
                throw new CustomException("FieldPlan", "Project ID do not exist");
            }

            if (activityAssignment == null) {
                log.error("Activity Assignment is mandatory in Activities");
                throw new CustomException("Activity", "Activity is mandatory");
            }
            if (StringUtils.isBlank(activityAssignment.getTenantId())) {
                log.error(TENANT_ID_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY);
                errorMap.put("TENANT_ID", "Tenant ID is mandatory");
            }
        }

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    private void validateActivityFacilityRequest(ActivityFacilityBulkRequest request) {
        Map<String, String> errorMap = new HashMap<>();

        if (request.getActivityFacilities() == null || request.getActivityFacilities().size() == 0) {
            log.error("Activity list is empty. Activity is mandatory");
            throw new CustomException("ACTIVITY", "Activity are mandatory");
        }

        // Prefetch facilities (one/few chunked bulk calls) and cache field plans by id, instead of
        // one HTTP call per facility for each lookup - avoids O(n) external round trips for large batches.
        Map<String, Facility> facilitiesById = prefetchFacilitiesForValidate(request.getRequestInfo(), request.getActivityFacilities());
        Map<String, FieldPlan> fieldPlanCache = new HashMap<>();

        for (ActivityFacility activityFacility : request.getActivityFacilities()) {
            if (activityFacility == null) {
                log.error("Activity Assignment is mandatory in Activities");
                throw new CustomException("Activity", "Activity is mandatory");
            }

            if (activityFacility.getFieldPlanId() == null) {
                log.error("Installation Plan ID is mandatory in Installation Plans");
                throw new CustomException("FieldPlan", "Project ID is mandatory");
            }
            // Get existing installation plan with fieldPlanId from project service (cached per fieldPlanId
            // since every facility in a batch typically shares the same field plan)
            FieldPlan existingFieldPlan = fieldPlanCache.computeIfAbsent(activityFacility.getFieldPlanId(),
                    id -> getFieldPlanById(request.getRequestInfo(), id, activityFacility.getTenantId()));
            if (existingFieldPlan == null) {
                log.error("Installation Plan ID do not exist");
                throw new CustomException("Activity_FieldPlan", "Installation Plan ID do not exist");
            }

            if (activityFacility.getFacilityId() == null) {
                log.error("Facility ID is mandatory in Installation Plans");
                throw new CustomException("Activity_FACILITY", "Facility ID is mandatory");
            }

            // Get existing facility with facilityId from the prefetched bulk-search result
            Facility existingfacility = facilitiesById.get(activityFacility.getFacilityId());
            if (existingfacility == null) {
                log.error("Facility ID do not exist");
                throw new CustomException("Activity_ERROR", "Facility ID do not exist");
            }

            if (StringUtils.isBlank(activityFacility.getTenantId())) {
                log.error(TENANT_ID_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY);
                errorMap.put("TENANT_ID", "Tenant ID is mandatory");
            }
            if (activityFacility.getActivityId() == null) {
                log.error(ACTIVITIES_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY);
                errorMap.put("ACTIVITIES", "Activity is mandatory");
            }
        }

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    private static final int FACILITY_BULK_VALIDATE_CHUNK_SIZE = 500;

    // Facility validation: chunked POST _bulk-search (not per-row GET).
    private Map<String, Facility> prefetchFacilitiesForValidate(RequestInfo requestInfo, List<ActivityFacility> activityFacilities) {
        LinkedHashSet<String> facilityIds = new LinkedHashSet<>();
        LinkedHashSet<String> tenantIds = new LinkedHashSet<>();
        for (ActivityFacility activityFacility : activityFacilities) {
            if (activityFacility == null) {
                continue;
            }
            if (activityFacility.getFacilityId() != null) {
                facilityIds.add(activityFacility.getFacilityId());
            }
            if (StringUtils.isNotBlank(activityFacility.getTenantId())) {
                tenantIds.add(activityFacility.getTenantId());
            }
        }
        if (facilityIds.isEmpty()) {
            return new HashMap<>();
        }
        List<String> tenantList = tenantIds.isEmpty() ? List.of(config.getTenantId()) : new ArrayList<>(tenantIds);
        Map<String, Facility> byFacilityId = new HashMap<>();
        List<String> idList = new ArrayList<>(facilityIds);
        for (int i = 0; i < idList.size(); i += FACILITY_BULK_VALIDATE_CHUNK_SIZE) {
            int end = Math.min(i + FACILITY_BULK_VALIDATE_CHUNK_SIZE, idList.size());
            List<String> chunk = new ArrayList<>(idList.subList(i, end));
            mergeFacilitiesFromBulkSearch(byFacilityId, requestInfo, tenantList, chunk);
        }
        log.debug("Prefetched {} facility record(s) for {} distinct facility id(s)", byFacilityId.size(), facilityIds.size());
        return byFacilityId;
    }

    private void mergeFacilitiesFromBulkSearch(Map<String, Facility> sink, RequestInfo requestInfo, List<String> tenantIds, List<String> facilityIdsChunk) {
        String url = config.getFacilityServiceHost() + config.getFacilityBulkSearchUrl();
        FacilityBulkSearchCriteria facilityCriteria = FacilityBulkSearchCriteria.forTenantAndFacilityIds(tenantIds, facilityIdsChunk);
        FacilityBulkSearchApiRequest body = FacilityBulkSearchApiRequest.builder()
                // Validation and enrichment, not the user browsing: run it as the service so the
                // jurisdiction ceiling on facility search does not turn a legitimate facility into
                // a "Facility ID do not exist" that aborts the caller's whole batch.
                .requestInfo(SystemRequestInfo.of(requestInfo))
                .facility(facilityCriteria)
                .build();
        log.debug("Calling facility bulk search at URL: {}, facility id count: {}", url, facilityIdsChunk.size());
        Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), body, Map.class);
        FacilitySearchResponse parsed = mapper.convertValue(response, FacilitySearchResponse.class);
        if (parsed == null || parsed.getFacilities() == null) {
            return;
        }
        for (Facility facility : parsed.getFacilities()) {
            if (facility.getFacilityId() != null) {
                sink.put(facility.getFacilityId(), facility);
            }
        }
    }

    private void validateRequestInfo(RequestInfo requestInfo) {
        if (requestInfo == null) {
            log.error("Request info is mandatory");
            throw new CustomException("REQUEST_INFO", "Request info is mandatory");
        }
        if (requestInfo.getUserInfo() == null) {
            log.error("UserInfo is mandatory in RequestInfo");
            throw new CustomException("USERINFO", "UserInfo is mandatory");
        }
        if (requestInfo.getUserInfo() != null && StringUtils.isBlank(requestInfo.getUserInfo().getUuid())) {
            log.error("UUID is mandatory in UserInfo");
            throw new CustomException("USERINFO_UUID", "UUID is mandatory");
        }
    }

    /* Validate Project Request MDMS data */
//    private void validateRequestMDMSData(ActivityRequest request, String tenantId, Map<String, String> errorMap) {
//        String rootTenantId = tenantId.split("\\.")[0];
//
//        //Get MDMS data using create project request and tenantId
//        Object mdmsData = mdmsUtils.mDMSCall(request, rootTenantId);
//
//        validateMDMSData(request.getFieldPlans(), mdmsData, errorMap);
//        log.info("Request data validated with MDMS");
//    }

    /* Validates the request data against MDMS data */
    private void validateMDMSData(List<FieldPlan> fieldPlans, Object mdmsData, Map<String, String> errorMap) {
        String mdmsRes = "$.MdmsRes.";
        final String jsonPathForActivities = mdmsRes + MDMS_COMMON_MASTERS_MODULE_NAME + "." + MASTER_ACTIVITIES + ".*.code";
        final String jsonPathForStateInfo = mdmsRes + MDMS_COMMON_MASTERS_MODULE_NAME + "." + MASTER_STATE_INFO + ".*.name";
        final String jsonPathForTenants = mdmsRes + MDMS_TENANT_MODULE_NAME + "." + MASTER_TENANTS + ".*";

        List<Object> activitiesRes = null;
        List<Object> stateInfoRes = null;
        List<Object> tenantRes = null;
        try {
            activitiesRes = JsonPath.read(mdmsData, jsonPathForActivities);
            stateInfoRes = JsonPath.read(mdmsData, jsonPathForStateInfo);
            tenantRes = JsonPath.read(mdmsData, jsonPathForTenants);
        } catch (Exception e) {
            log.error(e.getMessage());
            throw new CustomException("JSONPATH_ERROR", "Failed to parse mdms response");
        }

        for (FieldPlan fieldPlan : fieldPlans) {
            log.info("Validate Project type with MDMS");
            Map<String, Object> geographyDetails = fieldPlan.getGeographyDetails();
            List<Map<String, Object>> activities = fieldPlan.getActivities();
            String state = (String)geographyDetails.get("state");
            String mdmsNotPresent = IS_NOT_PRESENT_IN_MDMS;
//            if (!fieldPlan.getActivities().isEmpty() && !typeOfProjectRes.contains(fieldPlan.getActivities())) {
//                log.error("The project type: " + fieldPlan.getActivities() + mdmsNotPresent);
//                errorMap.put("INVALID_PROJECT_TYPE", "The project type: " + fieldPlan.getActivities() + mdmsNotPresent);
//            }
            log.info("Validate Tenant Id with MDMS");
            if (!StringUtils.isBlank(fieldPlan.getTenantId()) && !tenantRes.contains(fieldPlan.getTenantId())) {
                log.error("The tenant: " + fieldPlan.getTenantId() + mdmsNotPresent);
                errorMap.put("INVALID_TENANT", "The tenant: " + fieldPlan.getTenantId() + mdmsNotPresent);
            }
            log.info("Validate stateInfos with MDMS");
            if (!StringUtils.isBlank(state) && !stateInfoRes.contains(state)) {
                log.error("The state code: " + state + mdmsNotPresent);
                errorMap.put("INVALID_STATE_CODE", "The state code: " + state + mdmsNotPresent);
            }
        }
    }

    public FieldPlan getFieldPlanById(RequestInfo request, String fieldPlanId, String tenantId) {
        FieldPlanSearchCriteria fieldPlan = FieldPlanSearchCriteria.builder().ids(List.of(fieldPlanId)).tenantId(tenantId).build();
        FieldPlanSearchRequest fieldPlanRequest = FieldPlanSearchRequest.builder().requestInfo(request).fieldPlan(fieldPlan).build();
        String url = config.getFieldPlanServiceHost() + config.getFieldPlanServiceSearchUrl()+ "?tenantId="+tenantId+"&offset=0&limit=100";
        Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), fieldPlanRequest, Map.class);
        FieldPlanResponse fieldPlanResponse = mapper.convertValue(response, FieldPlanResponse.class);
        if(fieldPlanResponse != null && fieldPlanResponse.getFieldPlans() !=null && fieldPlanResponse.getFieldPlans().size() > 0){
            return fieldPlanResponse.getFieldPlans().get(0);
        }
        return null;
    }

    /**
     * Ids of every installation plan attached to a project, from field-planner. An unknown project
     * is not an error here - it simply has no installation plan, hence no installation report.
     */
    public List<String> getFieldPlanIdsByProjectId(RequestInfo requestInfo, String projectId, String tenantId) {
        return getFieldPlanIdsByProjectIds(requestInfo, List.of(projectId), tenantId);
    }

    /** Installation plans of all these projects, in one field-planner search. */
    public List<String> getFieldPlanIdsByProjectIds(RequestInfo requestInfo, List<String> projectIds, String tenantId) {
        String projectId = String.join(",", projectIds);
        FieldPlanSearchCriteria criteria = FieldPlanSearchCriteria.builder()
                .projectId(projectIds)
                .tenantId(tenantId)
                .build();
        FieldPlanSearchRequest fieldPlanRequest = FieldPlanSearchRequest.builder()
                .requestInfo(requestInfo)
                .fieldPlan(criteria)
                .build();
        String url = config.getFieldPlanServiceHost() + config.getFieldPlanServiceSearchUrl()
                + "?tenantId=" + tenantId + "&offset=0&limit=" + config.getMaxLimit();
        Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), fieldPlanRequest, Map.class);
        FieldPlanResponse fieldPlanResponse = mapper.convertValue(response, FieldPlanResponse.class);
        if (fieldPlanResponse == null || fieldPlanResponse.getFieldPlans() == null) {
            log.warn("No installation plan returned for projectId: {}", projectId);
            return Collections.emptyList();
        }
        List<String> fieldPlanIds = fieldPlanResponse.getFieldPlans().stream()
                .map(FieldPlan::getId)
                .filter(Objects::nonNull)
                .distinct()
                .toList();
        log.debug("Resolved {} installation plans for projectId: {}", fieldPlanIds.size(), projectId);
        return fieldPlanIds;
    }

    /**
     * Distinct projects of these installation plans, from field-planner searches by plan id (one
     * per maxLimit ids). A plan carries its project as projectId, or as the joined project.
     */
    public Set<String> getProjectIdsByFieldPlanIds(RequestInfo requestInfo, Collection<String> fieldPlanIds, String tenantId) {
        return new HashSet<>(getProjectNamesByFieldPlanIds(requestInfo, fieldPlanIds, tenantId).keySet());
    }

    /**
     * Projects of these installation plans as id -> name, from field-planner searches by plan id
     * (one per maxLimit ids). The name is null when the plan carries only the projectId.
     */
    public Map<String, String> getProjectNamesByFieldPlanIds(RequestInfo requestInfo, Collection<String> fieldPlanIds, String tenantId) {
        List<String> ids = fieldPlanIds.stream().filter(Objects::nonNull).distinct().toList();
        Map<String, String> namesByProjectId = new HashMap<>();
        int batchSize = Math.max(1, config.getMaxLimit());
        for (int from = 0; from < ids.size(); from += batchSize) {
            List<String> batch = ids.subList(from, Math.min(ids.size(), from + batchSize));
            FieldPlanSearchRequest fieldPlanRequest = FieldPlanSearchRequest.builder()
                    .requestInfo(requestInfo)
                    .fieldPlan(FieldPlanSearchCriteria.builder().ids(batch).tenantId(tenantId).build())
                    .build();
            String url = config.getFieldPlanServiceHost() + config.getFieldPlanServiceSearchUrl()
                    + "?tenantId=" + tenantId + "&offset=0&limit=" + batch.size();
            Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), fieldPlanRequest, Map.class);
            FieldPlanResponse fieldPlanResponse = mapper.convertValue(response, FieldPlanResponse.class);
            if (fieldPlanResponse == null || fieldPlanResponse.getFieldPlans() == null) {
                continue;
            }
            for (FieldPlan fieldPlan : fieldPlanResponse.getFieldPlans()) {
                String projectId = fieldPlan.getProjectId() != null ? fieldPlan.getProjectId()
                        : (fieldPlan.getProject() != null ? fieldPlan.getProject().getId() : null);
                if (projectId == null) {
                    continue;
                }
                String name = fieldPlan.getProject() != null ? fieldPlan.getProject().getName() : null;
                if (name != null || !namesByProjectId.containsKey(projectId)) {
                    namesByProjectId.put(projectId, name);
                }
            }
        }
        return namesByProjectId;
    }

    public void isActivityAsignmentWithinFieldPlan(FieldPlan fieldPlan, ActivityAssignment activityAssignment, Map<String, String> errorMap) {
        if (fieldPlan == null || activityAssignment == null) {
            log.error("Installation Plan or Activity is null");
            errorMap.put("FIELDPLAN", "Activity or Installation Plan is null");
        }

        Long fieldStart = fieldPlan.getStartDate();
        Long fieldEnd   = fieldPlan.getEndDate();
        Long activityStart   = activityAssignment.getStartDate();
        Long activityEnd     = activityAssignment.getEndDate();

        if (fieldStart == null || fieldEnd == null) {
            log.error("Installation Plan dates are not mandatory");
            errorMap.put("FIELDPLAN_PROJECT", "Installation Plan dates are not mandatory");
        }
        if (activityStart == null || activityEnd == null) {
            log.error("Activity dates are not mandatory");
            errorMap.put("ACTIVITY", "Activity dates are not mandatory");
        }

        if (activityStart < fieldStart) {
            log.error("The Activity start date is earlier than the Installation Plan start date");
            errorMap.put("FIELDPLAN_STARTDATE", "The Activity start date is earlier than the Installation Plan start date");
        }
        if (activityEnd > fieldEnd) {
            log.error("The Installation Plan end date is later than the Project end date");
            errorMap.put("FIELDPLAN_ENDDATE", "The Activity end date is later than the Installation Plan end date");
        }
    }


    /* Validates search Installation Plan request body and parameters*/
    public void validateSearchActivityRequest(ActivityFacilitySearchRequest request, Integer limit, Integer offset, String tenantId) {
        Map<String, String> errorMap = new HashMap<>();
        RequestInfo requestInfo = request.getRequestInfo();

        //Verify if RequestInfo and UserInfo is present
        validateRequestInfo(requestInfo);
        //Verify if search installation plan request parameters are valid
        validateSearchFieldPlanRequestParams(limit, offset, tenantId);
        //Verify if search installation plan request is valid
        validateSearchRequest(request.getCriteria(), tenantId);
        //Verify MDMS Data
        // TODO: Uncomment and fix as per HCM once we get clarity
        // validateRequestMDMSData(project, tenantId, errorMap);

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    /* Validates search Installation Plan request body and parameters*/
    public void validateSearchAssignActivityRequest(ActivityAssignmentSearchRequest request, Integer limit, Integer offset, String tenantId) {
        Map<String, String> errorMap = new HashMap<>();
        RequestInfo requestInfo = request.getRequestInfo();

        //Verify if RequestInfo and UserInfo is present
        validateRequestInfo(requestInfo);
        //Verify if search installation plan request parameters are valid
        validateSearchFieldPlanRequestParams(limit, offset, tenantId);
        //Verify if search installation plan request is valid
        validateActivityAssignmentSearchRequest(request.getCriteria(), tenantId);
        //Verify MDMS Data
        // TODO: Uncomment and fix as per HCM once we get clarity
        // validateRequestMDMSData(project, tenantId, errorMap);

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    public void validateActivityFacilityDeleteRequest(ActivityFacilityBulkRequest request) {
        Map<String, String> errorMap = new HashMap<>();

        if (request.getActivityFacilities() == null || request.getActivityFacilities().size() == 0) {
            log.error("Activity list is empty. Activity is mandatory");
            throw new CustomException("ACTIVITY", "Activity are mandatory");
        }

        for (ActivityFacility activityFacility : request.getActivityFacilities()) {
            if (activityFacility == null) {
                log.error("Activity Facility is mandatory in Activities");
                throw new CustomException("Activity", "Activity is mandatory");
            }

            if (activityFacility.getId() == null) {
                log.error("Id is mandatory in Activity Facility");
                throw new CustomException("Activity_FACILITY", "ID is mandatory in Activity Facility");
            }
        }

        if (!errorMap.isEmpty())
            throw new CustomException(errorMap);
    }

    /* Validates if search Project request parameters are valid */
    private void validateSearchFieldPlanRequestParams(Integer limit, Integer offset, String tenantId) {
        if (limit == null) {
            log.error("limit is mandatory parameter in Project search");
            throw new CustomException("SEARCH_PROJECT.LIMIT", "limit is mandatory for Project Search");
        }

        if (offset == null) {
            log.error("offset is mandatory parameter in Project search");
            throw new CustomException("SEARCH_PROJECT.OFFSET", "offset is mandatory for Project Search");
        }

        if (StringUtils.isBlank(tenantId)) {
            log.error("tenantId is mandatory parameter in Project search");
            throw new CustomException("SEARCH_PROJECT.TENANT_ID", "tenantId is mandatory for Project Search");
        }
    }

    /* Validates Search Project Request body */
    private void validateSearchRequest(ActivityFacilitySearchCriteria criteria, String tenantId) {
        checkFieldPlansIfEmpty(criteria);

        doNullAndEmptyChecks(tenantId, criteria);
    }

    private void validateActivityAssignmentSearchRequest(ActivityAssignmentSearchCriteria criteria, String tenantId) {
        if (criteria == null) {
            log.error("Activity is empty. Activity is mandatory");
            throw new CustomException("Activity", "Activity are mandatory");
        }

        doNullAndEmptyChecksActivityAssignment(tenantId, criteria);
    }

    private static void checkFieldPlansIfEmpty(ActivityFacilitySearchCriteria activityFacilities) {
        if (activityFacilities == null) {
            log.error("Activity is empty. Activity is mandatory");
            throw new CustomException("Activity", "Activity are mandatory");
        }
    }

    private static void doNullAndEmptyChecks(String tenantId, ActivityFacilitySearchCriteria activityFacility) {
        if (activityFacility == null) {
            log.error("installation plan is mandatory in Installation Plans");
            throw new CustomException("FIELDPLAN", "Installation Plan is mandatory");
        }
        if (StringUtils.isBlank(activityFacility.getTenantId())) {
            log.error(TENANT_ID_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY);
            throw new CustomException("TENANT_ID", "Tenant ID is mandatory");
        }
        if ((activityFacility.getIds()==null || activityFacility.getIds().isEmpty()) && (activityFacility.getFieldPlanId()==null || activityFacility.getFieldPlanId().isEmpty())
                && (activityFacility.getStatuses()==null || activityFacility.getStatuses().isEmpty()) && (activityFacility.getActivityId()==null || activityFacility.getActivityId().isEmpty())
                && StringUtils.isBlank(activityFacility.getAssignedToMe())
                && StringUtils.isBlank(activityFacility.getAssignedUserId())
                && (activityFacility.getBoundaryCodes()==null || activityFacility.getBoundaryCodes().isEmpty())
                && (activityFacility.getProjectIds()==null || activityFacility.getProjectIds().isEmpty())
                && (activityFacility.getSystemTypes()==null || activityFacility.getSystemTypes().isEmpty())
                && activityFacility.getAssignedFrom()==null && activityFacility.getAssignedTo()==null
                && (activityFacility.getFacilityId()==null || activityFacility.getFacilityId().isEmpty())
                && (activityFacility.getActivityCodes()==null || activityFacility.getActivityCodes().isEmpty())
                && StringUtils.isBlank(activityFacility.getFacilityName()))
        {
            log.error("Any one Activity search field is required for Installation Plan Search");
            throw new CustomException("ACTIVITY_SEARCH_FIELDS", "Any one activity search field is required");
        }
        if (activityFacility.getAssignedFrom() != null && activityFacility.getAssignedTo() != null
                && activityFacility.getAssignedFrom() > activityFacility.getAssignedTo()) {
            throw new CustomException("INVALID_DATE_RANGE", "assignedFrom must not be after assignedTo");
        }

        if (!activityFacility.getTenantId().equals(tenantId)) {
            log.error("Tenant Id must be same in URL param as well as project request body");
            throw new CustomException("MULTIPLE_TENANTS", "Tenant Id must be same in URL param and project request");
        }
    }

    private static void doNullAndEmptyChecksActivityAssignment(String tenantId, ActivityAssignmentSearchCriteria criteria) {
        if (criteria == null) {
            log.error("installation plan is mandatory in Installation Plans");
            throw new CustomException("FIELDPLAN", "Installation Plan is mandatory");
        }
        if (StringUtils.isBlank(criteria.getTenantId())) {
            log.error(TENANT_ID_IS_MANDATORY_IN_ACTIVITY_REQUEST_BODY);
            throw new CustomException("TENANT_ID", "Tenant ID is mandatory");
        }
        if ((criteria.getIds()==null || criteria.getIds().isEmpty()) && (criteria.getFieldPlanId()==null || criteria.getFieldPlanId().isEmpty())
                && (criteria.getStatuses()==null || criteria.getStatuses().isEmpty()) && (criteria.getActivityId()==null || criteria.getActivityId().isEmpty())
                && StringUtils.isBlank(criteria.getAssignedTo()) && StringUtils.isBlank(criteria.getTenantId())
                && StringUtils.isBlank(criteria.getFieldPlanCode())
                && StringUtils.isBlank(criteria.getAssignedBy()))
        {
            log.error("Any one Activity search field is required for Installation Plan Search");
            throw new CustomException("ACTIVITY_SEARCH_FIELDS", "Any one activity search field is required");
        }

        if (!criteria.getTenantId().equals(tenantId)) {
            log.error("Tenant Id must be same in URL param as well as project request body");
            throw new CustomException("MULTIPLE_TENANTS", "Tenant Id must be same in URL param and project request");
        }
    }

    /* Validates if all Installation Plans have same tenant Id */
    private void validateMultipleTenantIds(ActivityRequest request) {
        List<ActivityFacility> activityFacilities = request.getActivityFacilities();
        String firstTenantId = activityFacilities.get(0).getTenantId();
        if (activityFacilities.stream().anyMatch(p -> !p.getTenantId().equals(firstTenantId))) {
            log.error("All installation plans in Installation Plan request must have same tenant Id");
            throw new CustomException("MULTIPLE_TENANTS", "All Activities must have same tenant Id. Please create new request for different tentant id");
        }
    }

    /* Validates projects data in update request against projects data fetched from database */
    public void validateUpdateAgainstDB(List<ActivityFacility> activitiesFacilityFromRequest, List<ActivityFacility> activitiesFacilityFromDB) {
        if (CollectionUtils.isEmpty(activitiesFacilityFromDB)) {
            log.error("The activities Facility records that you are trying to update does not exists in the system");
            throw new CustomException("INVALID_ACTIVITY_UPDATE", "The records that you are trying to update does not exists in the system");
        }
        Long currentTimestamp = Instant.now().toEpochMilli();
        // Calculate the timestamp for midnight (12:00 AM) of the next date, plus 24 hours, in UTC
        Instant nextDateInstantUTC = Instant.ofEpochMilli(currentTimestamp)
                .plus(Duration.ofDays(1))  // Add 1 day to get the next date
                .atZone(ZoneOffset.UTC)
                .toLocalDate()  // Extract the date part
                .atStartOfDay(ZoneOffset.UTC)  // Set the time to midnight
                .toInstant()// Convert to Instant
                .plus(Duration.ofDays(1));  // Add 1 day

        Long nextDateTimestampUTC = nextDateInstantUTC.toEpochMilli();
        for (ActivityFacility activityFacility : activitiesFacilityFromRequest) {
            ActivityFacility activityFacilityFromDB = activitiesFacilityFromDB.stream().filter(p -> p.getId().equals(activityFacility.getId())).findFirst().orElse(null);

            if (activityFacilityFromDB == null) {
                log.error("The activity facilty id " + activityFacility.getId() + " that you are trying to update does not exists for the activity");
                throw new CustomException("INVALID_ACTIVITY_UPDATE", "The activity id " + activityFacility.getId() + " that you are trying to update does not exists for the Activity");
            }
        }
    }

    /* Validates projects data in update request against projects data fetched from database */
    public void validateUpdateActivityAssignmentAgainstDB(List<ActivityAssignment> activitiesAssignmentFromRequest, List<ActivityAssignment> activitiesAssignmentFromDB) {
        if (CollectionUtils.isEmpty(activitiesAssignmentFromDB)) {
            log.error("The activities Assignment records that you are trying to update does not exists in the system");
            throw new CustomException("INVALID_ACTIVITY_UPDATE", "The records that you are trying to update does not exists in the system");
        }
        Long currentTimestamp = Instant.now().toEpochMilli();
        // Calculate the timestamp for midnight (12:00 AM) of the next date, plus 24 hours, in UTC
        Instant nextDateInstantUTC = Instant.ofEpochMilli(currentTimestamp)
                .plus(Duration.ofDays(1))  // Add 1 day to get the next date
                .atZone(ZoneOffset.UTC)
                .toLocalDate()  // Extract the date part
                .atStartOfDay(ZoneOffset.UTC)  // Set the time to midnight
                .toInstant()// Convert to Instant
                .plus(Duration.ofDays(1));  // Add 1 day

        Long nextDateTimestampUTC = nextDateInstantUTC.toEpochMilli();
        for (ActivityAssignment activityAssignment : activitiesAssignmentFromRequest) {
            ActivityAssignment activityAsignmentFromDB = activitiesAssignmentFromDB.stream().filter(p -> p.getId().equals(activityAssignment.getId())).findFirst().orElse(null);

            if (activityAsignmentFromDB == null) {
                log.error("The activity assignment id " + activityAssignment.getId() + " that you are trying to update does not exists for the activity");
                throw new CustomException("INVALID_ACTIVITY_ASSIGNMENT_UPDATE", "The activity id " + activityAssignment.getId() + " that you are trying to update does not exists for the Activity");
            }

            validateStartDateAndEndDateAgainstDB(activityAssignment, activityAsignmentFromDB, currentTimestamp, nextDateTimestampUTC);
        }
    }

    private void validateStartDateAndEndDateAgainstDB(ActivityAssignment activityAssignment, ActivityAssignment activityAssignmentFromDB, Long currentTimestamp, Long nextDateTimestampUTC) {
        String errorMessage = "";
        // Check if the installation plan start date is not null and whether it's different from the one in the database
        errorMessage = getErrorMessage(activityAssignment, activityAssignmentFromDB, currentTimestamp, nextDateTimestampUTC, errorMessage);
        // If there's an error message, log it and throw a CustomException
        if (!errorMessage.trim().isEmpty()) {
            log.error(errorMessage);
            throw new CustomException("INVALID_PROJECT_MODIFY", errorMessage);
        }

        errorMessage = "";
        // Check if the project end date is not null and whether it's different from the one in the database
        if (activityAssignment.getEndDate() != null) {
            // Check if the project end date is before the current timestamp or within 24 hours from the next date's midnight
            if (activityAssignment.getEndDate().compareTo(activityAssignmentFromDB.getEndDate()) < 0) {
                if (activityAssignment.getEndDate().compareTo(currentTimestamp) < 0) {
                    errorMessage = "The installation plan end date cannot be updated as it has already ended. The installation plan end date cannot be decreased to a past date.";
                } else if (activityAssignment.getEndDate().compareTo(nextDateTimestampUTC) < 0) {
                    errorMessage = "The installation plan end date cannot be updated as it should be at least 24 hours in advance from the current time and start after the next day onwards.";
                }
            }
        } else {
            errorMessage = "The installation plan end date cannot be updated as it is null.";
        }
        // If there's an error message, log it and throw a CustomException
        if (!errorMessage.trim().isEmpty()) {
            log.error(errorMessage);
            throw new CustomException("INVALID_PROJECT_MODIFY", errorMessage);
        }
    }

    private static String getErrorMessage(ActivityAssignment activityAssignment, ActivityAssignment activityAssignmentFromDB, Long currentTimestamp, Long nextDateTimestampUTC, String errorMessage) {
        if (activityAssignment.getStartDate() != null) {
            // Check if the project start date is different from the one in the database
            if (activityAssignment.getStartDate().compareTo(activityAssignmentFromDB.getStartDate()) != 0) {
                // Check if the project start date is before the current timestamp or within 24 hours from the next date's midnight
                if (activityAssignmentFromDB.getStartDate().compareTo(currentTimestamp) < 0) {
                    errorMessage = "The installation plan start date cannot be updated as the installation plan has already started.";
                } else if (activityAssignment.getStartDate().compareTo(nextDateTimestampUTC) < 0) {
                    errorMessage = "The installation plan start date cannot be updated as it should be at least 24 hours in advance from the current time and start after the next day onwards.";
                }
            }
        } else {
            errorMessage = "The project start date cannot be updated as it is null.";
        }
        return errorMessage;
    }

    public Facility getFacilityById(String facilityId) {

        String url = activityConfiguration.getFacilityServiceHost() + activityConfiguration.getFacilityServiceSearchUrlV2()+ "?facilityId="+facilityId;
        Object response = serviceRequest.fetchResult(new StringBuilder(url));

        FacilitySearchResponse facilityList = mapper.convertValue(response, FacilitySearchResponse.class);
        if(facilityList != null && facilityList.getFacilities() !=null && facilityList.getFacilities().size() > 0){
            return facilityList.getFacilities().get(0);
        }
        return null;
    }

    public OrgUserEnriched getUserOrgById(ActivityFacilitySearchRequest request, ActivityFacility activityFacility) {
        String userId = activityFacility.getAssignedUser();
        List<String> userIds = new ArrayList<>();
        userIds.add(userId);
        OrgUserSearchCriteria criteria = OrgUserSearchCriteria.builder().userId(userIds).build();
        OrgUserSearchRequest searchRequest = OrgUserSearchRequest.builder().requestInfo(request.getRequestInfo()).criteria(criteria).build();
        String url = activityConfiguration.getOrgUserHost() + activityConfiguration.getOrgUserSearchUrl()+ "?tenantId="+activityFacility.getTenantId()+"&offset=0&limit=100";
        Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), searchRequest, Map.class);

        OrgUserResponseSearch orgUserResponse = mapper.convertValue(response, OrgUserResponseSearch.class);
        if (orgUserResponse != null && orgUserResponse.getOrgUsers() != null && !orgUserResponse.getOrgUsers().isEmpty()) {
//            throw new CustomException("USER_NOT_FOUND", "User not found with ID: " + userId);
            return orgUserResponse.getOrgUsers().get(0);
        }

        return null;
    }

    public FieldPlanFacilityBulkResponse getFieldPlanFacilityById(RequestInfo request, String fieldPlanId, String tenantId) {
        FieldPlanFacilitySearch fieldPlanFacility = FieldPlanFacilitySearch.builder().field_plan_id(List.of(fieldPlanId)).build();
        FieldPlanFacilitySearchRequest fieldPlanRequest = FieldPlanFacilitySearchRequest.builder().requestInfo(request).criteria(fieldPlanFacility).build();
        String url = config.getFieldPlanServiceHost() + config.getFieldPlanFacilityServiceSearchUrl()+ "?tenantId="+tenantId+"&offset=0&limit=100";
        Object response = serviceRequestRepository.fetchResult(new StringBuilder(url), fieldPlanRequest, Map.class);
        FieldPlanFacilityBulkResponse fieldPlanResponse = mapper.convertValue(response, FieldPlanFacilityBulkResponse.class);
        if(fieldPlanResponse != null && fieldPlanResponse.getFieldPlanFacilities() !=null && fieldPlanResponse.getFieldPlanFacilities().size() > 0){
            return fieldPlanResponse;
        }
        return null;
    }

    public Employee getUserById(Object request, String userId) {

        String url = config.getHrmsHost() + config.getHrmsSearchUrl()+ "?tenantId=in&uuids="+userId;
        Object response = serviceRequest.fetchResult(new StringBuilder(url), request);

        EmployeeResponse employeeResponse = mapper.convertValue(response, EmployeeResponse.class);
        if (employeeResponse == null || employeeResponse.getEmployees() == null || employeeResponse.getEmployees().isEmpty()) {
            throw new CustomException("EMPLOYEE_NOT_FOUND", "Employee not found with ID: " + userId);
        }
        return employeeResponse.getEmployees().get(0);
    }
}