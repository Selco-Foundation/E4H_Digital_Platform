package org.egov.activity.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.exception.ExceptionUtils;
import org.egov.activity.repository.ActivityAssignmentRepository;
import org.egov.activity.util.ActivityServiceUtil;
import org.egov.activity.util.BoundaryUtil;
import org.egov.common.contract.models.AuditDetails;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.producer.Producer;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.repository.ActivityFacilityRepository;
import org.egov.activity.service.enrichment.ActivityEnrichment;
import org.egov.activity.validator.ActivityValidator;
import org.egov.activity.web.models.*;
import org.egov.activity.web.models.reportversion.ActivityFacilityReportVersion;
import org.egov.common.models.core.SearchResponse;
import org.egov.tracer.model.CustomException;
import org.egov.tracer.model.ServiceCallException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Array;
import org.apache.commons.lang3.StringUtils;
import org.springframework.util.CollectionUtils;

import java.util.*;
import java.util.stream.Collectors;

import static org.egov.activity.util.ActivityConstants.APPROVED_BY_QC_SPOC;
import static org.egov.activity.util.ActivityConstants.INSTALLATION_REPORT_PART_B_EDITOR;
import static org.egov.activity.util.ActivityConstants.REMOVABLE_ACTIVITY_FACILITY_STATUSES;
import static org.egov.activity.util.ActivityConstants.SUBMITTED_BY_SUPERVISOR;
import static org.egov.common.utils.CommonUtils.populateErrorDetails;

@Service
@Slf4j
public class ActivityService {

    private static final String INSTALLATION_REPORT_BOM_DOCUMENT_TYPE = "INSTALLATION_REPORT_BOM";

    private final ActivityFacilityRepository activityFacilityRepository;

    private final ActivityAssignmentRepository activityAssignmentRepository;
    private final Producer producer;
    private final ActivityServiceUtil activityServiceUtil;
    private final ActivityEnrichment activityEnrichment;
    private final ActivityValidator activityValidator;
    private final ActivityConfiguration activityConfiguration;
    private final FacilityWorkflowService workflowService;
    private ServiceRequestRepository serviceRequest;
    private final JdbcTemplate jdbcTemplate;
    private final ActivityFacilityUsersService facilityUsersService;

    private BoundaryUtil boundaryUtil;

    private final AmcSchedulerService amcSchedulerService;

    private final ActivityAnalyticsService activityAnalyticsService;
    private final ActivityFacilityUserFanoutService facilityUserFanoutService;
    private final BomPdfService bomPdfService;
    private final ReviewerActionGuard reviewerActionGuard;
    private final ReportVersionService reportVersionService;

    @Qualifier("objectMapper")
    private final ObjectMapper mapper;

    @Autowired
    public ActivityService(
            ActivityFacilityRepository activityFacilityRepository, ActivityEnrichment activityEnrichment, ActivityConfiguration activityConfiguration, ActivityValidator activityValidator,
            Producer producer, FacilityWorkflowService workflowService, ActivityServiceUtil activityServiceUtil, ServiceRequestRepository serviceRequest, JdbcTemplate jdbcTemplate, ActivityFacilityUsersService facilityUsersService, @Qualifier("objectMapper") ObjectMapper mapper, ActivityAssignmentRepository activityAssignmentRepository, BoundaryUtil boundaryUtil, AmcSchedulerService amcSchedulerService, ActivityAnalyticsService activityAnalyticsService, BomPdfService bomPdfService, ActivityFacilityUserFanoutService facilityUserFanoutService, ReviewerActionGuard reviewerActionGuard, ReportVersionService reportVersionService) {
            this.producer = producer;
            this.activityConfiguration = activityConfiguration;
            this.activityFacilityRepository = activityFacilityRepository;
            this.activityEnrichment = activityEnrichment;
            this.workflowService = workflowService;
            this.jdbcTemplate = jdbcTemplate;
            this.activityServiceUtil = activityServiceUtil;
            this.serviceRequest = serviceRequest;
            this.facilityUsersService = facilityUsersService;
            this.mapper = mapper;
            this.activityValidator = activityValidator;
            this.activityAssignmentRepository = activityAssignmentRepository;
            this.boundaryUtil = boundaryUtil;
            this.amcSchedulerService = amcSchedulerService;
            this.activityAnalyticsService = activityAnalyticsService;
            this.facilityUserFanoutService = facilityUserFanoutService;
            this.bomPdfService = bomPdfService;
            this.reviewerActionGuard = reviewerActionGuard;
            this.reportVersionService = reportVersionService;
    }

    public List<Activity> createActivity(ActivityBulkRequest request) {
        log.trace("createActivity method invoked");
        List<Activity> activities = request.getActivities();
        int activityCount = activities != null ? activities.size() : 0;
        log.info("Received request to create bulk activities, count: {}", activityCount);
        try {
            log.debug("Processing {} activities for enrichment", activityCount);
            for (Activity activity : activities) {
                log.trace("Enriching activity with id: {}", activity.getId());
                activityEnrichment.enrichActivityRequestOnCreate(activity, request.getRequestInfo());
            }
            log.debug("Pushing activities to topic: {}", activityConfiguration.getCreateActivityTopic());
            producer.push(activityConfiguration.getCreateActivityTopic(), request);
            log.info("Successfully created {} activities", activityCount);
        } catch (Exception exception) {
            log.error("Error occurred while creating activities, count: {}", activityCount, exception);
        }

        return activities;
    }

    public List<ActivityFacility> createActivityFacility(ActivityFacilityBulkRequest request) {
        log.trace("createActivityFacility method invoked");
        log.info("Received request to create bulk activity facilities");
        activityValidator.validateCreateActivityFacilityRequest(request);
        List<ActivityFacility> activityFacilities = request.getActivityFacilities();
        int facilityCount = activityFacilities != null ? activityFacilities.size() : 0;
        log.debug("Processing {} activity facilities", facilityCount);
        List<ActivityFacilityUser> activityFacilityUsers = new ArrayList<>();

        try {
            // Resolve all distinct activity codes in one query instead of one query per facility -
            // most/all facilities in a batch share the same activity code.
            List<String> activityCodes = activityFacilities.stream()
                    .map(ActivityFacility::getActivityId)
                    .filter(Objects::nonNull)
                    .distinct()
                    .toList();
            Map<String, Activity> activityByCode = activityFacilityRepository.getActivitiesByCodes(activityCodes).stream()
                    .collect(Collectors.toMap(Activity::getCode, activity -> activity, (a, b) -> a));

            // A facility removed from a scheduled installation plan keeps its row, soft-deleted. When it is
            // linked to the same plan again, that row is brought back instead of inserting a new one: the
            // (tenant, facility, activity, plan) unique index counts deleted rows, and a duplicate insert
            // would fail the whole persister batch, taking every other new facility down with it.
            Map<String, ActivityFacility> softDeletedByKey = findSoftDeletedActivityFacilities(activityFacilities, request.getRequestInfo());
            List<ActivityFacility> toCreate = new ArrayList<>();
            List<ActivityFacility> toRevive = new ArrayList<>();

            for (ActivityFacility activityFacility : activityFacilities) {
                Activity activity = activityByCode.get(activityFacility.getActivityId());
                ActivityFacility softDeleted = activity == null ? null
                        : softDeletedByKey.get(activityFacilityKey(activityFacility.getFacilityId(), activity.getId(), activityFacility.getFieldPlanId()));
                if (softDeleted != null) {
                    log.info("Reviving soft-deleted activity facility {} for facility {} on installation plan {}",
                            softDeleted.getId(), activityFacility.getFacilityId(), activityFacility.getFieldPlanId());
                    enrichActivityFacilityOnRevive(activityFacility, softDeleted, request.getRequestInfo());
                    toRevive.add(activityFacility);
                } else {
                    log.trace("Enriching activity facility with id: {}", activityFacility.getId());
                    activityEnrichment.enrichActivityFacilityRequestOnCreate(activityFacility, request.getRequestInfo(), activityByCode);
                    toCreate.add(activityFacility);
                }
                List<ActivityFacilityUser> usersFacility = new ArrayList<>();
                // Get reviewer users. Can see facility activity on UI directly by getting installation plan first
                if(activityFacility.getReviewerUser() != null && !activityFacility.getReviewerUser().isEmpty()){
                    for (String userId : activityFacility.getReviewerUser()){
                        ActivityFacilityUser facilityUser = ActivityFacilityUser.builder()
                                .activityFacilityId(activityFacility.getId())
                                .userId(userId)
                                .tenantId(activityFacility.getTenantId())
                                .isDeleted(false)
                                .build();
                        usersFacility.add(facilityUser);
                    }
                }

                // Get staff users. Can see facility once activity facility status = ASSIGNED_TO_FIELD_STAFF
                if(activityFacility.getFieldStaffUsers() != null && !activityFacility.getFieldStaffUsers().isEmpty()){
                    for (String userId : activityFacility.getFieldStaffUsers()){
                        ActivityFacilityUser facilityUser = ActivityFacilityUser.builder()
                                .activityFacilityId(activityFacility.getId())
                                .userId(userId)
                                .tenantId(activityFacility.getTenantId())
                                .isDeleted(false)
                                .build();
                        usersFacility.add(facilityUser);
                    }
                }

                // Get supervisor users. Can see facility once activity facility status = ASSIGNED_TO_FIELD_STAFF
                if(activityFacility.getFieldSupervisorUsers() != null && !activityFacility.getFieldSupervisorUsers().isEmpty()){
                    for (String userId : activityFacility.getFieldSupervisorUsers()){
                        ActivityFacilityUser facilityUser = ActivityFacilityUser.builder()
                                .activityFacilityId(activityFacility.getId())
                                .userId(userId)
                                .tenantId(activityFacility.getTenantId())
                                .isDeleted(false)
                                .build();
                        usersFacility.add(facilityUser);
                    }
                }
                // remove Duplicate activity facility users if the same user is REVIEWER, STAFF and SUPERVISOR
                Set<String> seenUsers = new HashSet<>();
                usersFacility = usersFacility.stream().filter(a -> seenUsers.add(a.getUserId()))
                        .toList();
                activityFacilityUsers.addAll(usersFacility);
            }


            // Create linked users, so that reviewer, staff and supervisor are linked to each activity facility. Reviewer can see list of activities on UI.
            if(activityFacilityUsers != null && !activityFacilityUsers.isEmpty()){
                log.debug("Creating {} activity facility user mappings", activityFacilityUsers.size());
                ActivityFacilityUserBulkRequest activityFacilityUserBulkRequest = ActivityFacilityUserBulkRequest.builder()
                        .requestInfo(request.getRequestInfo())
                        .activityFacilityUsers(activityFacilityUsers)
                        .build();
                // Non-throwing: with the staffing fan-out in place, pairs can already exist by
                // the time a plan is (re)scheduled, and the throwing variant would abort this
                // whole batch - including the facility push below - inside a swallowed catch.
                facilityUsersService.createMissingActivityFacilityUsers(activityFacilityUserBulkRequest);
            }

            if (!toCreate.isEmpty()) {
                log.debug("Pushing activity facilities to topic: {}", activityConfiguration.getCreateActivityFacilityTopic());
                pushActivityFacilitiesInSizeBatches(toCreate, request.getRequestInfo());
            }
            if (!toRevive.isEmpty()) {
                // The delete topic is the one that writes isDeleted; with isDeleted=false it un-deletes.
                // No create-topic push, so the auto SCHEDULED -> ASSIGN_FIELD_STAFF workflow run is not
                // repeated: the row keeps the workflow state it had when it was removed, and removal is
                // only allowed in SCHEDULED / ASSIGNED_TO_FIELD_STAFF / ASSIGNED_TO_FIELD_SUPERVISOR.
                log.debug("Pushing {} revived activity facilities to topic: {}", toRevive.size(), activityConfiguration.getDeleteActivityFacilityTopic());
                producer.push(activityConfiguration.getDeleteActivityFacilityTopic(), ActivityFacilityBulkRequest.builder()
                        .requestInfo(request.getRequestInfo())
                        .activityFacilities(toRevive)
                        .build());
            }
            log.info("Successfully created {} and revived {} activity facilities", toCreate.size(), toRevive.size());
        } catch (Exception exception) {
            log.error("Error occurred while creating activity facilities, count: {}", facilityCount, exception);
        }

        return activityFacilities;
    }

    /**
     * The soft-deleted activity facilities of the requested installation plans and facilities, keyed by
     * {@link #activityFacilityKey}. Unscoped and with deleted rows included: an internal existence check,
     * not a listing.
     */
    private Map<String, ActivityFacility> findSoftDeletedActivityFacilities(List<ActivityFacility> requested, RequestInfo requestInfo) {
        List<String> fieldPlanIds = requested.stream().map(ActivityFacility::getFieldPlanId)
                .filter(StringUtils::isNotBlank).distinct().toList();
        List<String> facilityIds = requested.stream().map(ActivityFacility::getFacilityId)
                .filter(StringUtils::isNotBlank).distinct().toList();
        if (fieldPlanIds.isEmpty() || facilityIds.isEmpty()) {
            return Collections.emptyMap();
        }

        String tenantId = activityConfiguration.getTenantId();
        int limit = activityConfiguration.getMaxLimit();
        Map<String, ActivityFacility> softDeletedByKey = new HashMap<>();
        for (int offset = 0; ; offset += limit) {
            ActivityFacilitySearchRequest searchRequest = ActivityFacilitySearchRequest.builder()
                    .criteria(ActivityFacilitySearchCriteria.builder()
                            .fieldPlanId(fieldPlanIds)
                            .facilityId(facilityIds)
                            .tenantId(tenantId)
                            .build())
                    .requestInfo(requestInfo)
                    .build();
            List<ActivityFacility> page = activityFacilityRepository.getActivitiesFacilityUnscoped(
                    searchRequest, limit, offset, tenantId, true, null);
            if (page == null || page.isEmpty()) {
                break;
            }
            for (ActivityFacility stored : page) {
                if (Boolean.TRUE.equals(stored.getIsDeleted())) {
                    softDeletedByKey.putIfAbsent(activityFacilityKey(stored.getFacilityId(), stored.getActivityId(), stored.getFieldPlanId()), stored);
                }
            }
            if (page.size() < limit) {
                break;
            }
        }
        return softDeletedByKey;
    }

    private static String activityFacilityKey(String facilityId, String activityId, String fieldPlanId) {
        return facilityId + "|" + activityId + "|" + fieldPlanId;
    }

    /**
     * Turns a create request item into the un-delete of its stored row: the stored id, activity uuid and
     * workflow status, the request's (current) additional details, and update audit details.
     */
    private void enrichActivityFacilityOnRevive(ActivityFacility activityFacility, ActivityFacility softDeleted, RequestInfo requestInfo) {
        activityFacility.setId(softDeleted.getId());
        activityFacility.setActivityId(softDeleted.getActivityId());
        activityFacility.setStatus(softDeleted.getStatus());
        activityFacility.setIsDeleted(false);
        if (activityFacility.getAdditionalDetails() == null) {
            activityFacility.setAdditionalDetails(softDeleted.getAdditionalDetails());
        }
        activityEnrichment.enrichActivityFacilityRequestOnUpdate(activityFacility, softDeleted, requestInfo);
    }

    /**
     * Splits activityFacilities into consecutive runs whose combined serialized size stays under
     * {@link ActivityConfiguration#getCreateActivityFacilityBatchMaxBytes()}, and pushes one Kafka
     * message per run. A single item that alone exceeds the threshold is still pushed alone
     * (best effort) rather than dropped - that item's own producer.push failure surfaces normally.
     */
    private void pushActivityFacilitiesInSizeBatches(List<ActivityFacility> activityFacilities, RequestInfo requestInfo) {
        int maxBatchBytes = activityConfiguration.getCreateActivityFacilityBatchMaxBytes();
        List<ActivityFacility> currentBatch = new ArrayList<>();
        long currentBatchBytes = 0;

        for (ActivityFacility activityFacility : activityFacilities) {
            long itemBytes = estimateSerializedSize(activityFacility);
            if (!currentBatch.isEmpty() && currentBatchBytes + itemBytes > maxBatchBytes) {
                pushActivityFacilityBatch(currentBatch, requestInfo);
                currentBatch = new ArrayList<>();
                currentBatchBytes = 0;
            }
            currentBatch.add(activityFacility);
            currentBatchBytes += itemBytes;
        }
        if (!currentBatch.isEmpty()) {
            pushActivityFacilityBatch(currentBatch, requestInfo);
        }
    }

    private void pushActivityFacilityBatch(List<ActivityFacility> batch, RequestInfo requestInfo) {
        ActivityFacilityBulkRequest batchRequest = ActivityFacilityBulkRequest.builder()
                .requestInfo(requestInfo)
                .activityFacilities(batch)
                .build();
        producer.push(activityConfiguration.getCreateActivityFacilityTopic(), batchRequest);
        log.info("Pushed activity facility batch of {} items", batch.size());
    }

    private long estimateSerializedSize(ActivityFacility activityFacility) {
        try {
            return mapper.writeValueAsBytes(activityFacility).length;
        } catch (Exception e) {
            log.warn("Could not estimate serialized size for activityFacility {}, assuming 0 bytes", activityFacility.getId(), e);
            return 0;
        }
    }

    public List<ActivityAssignment> createActivityAssignment(ActivityAssignmentBulkRequest request) {
        log.trace("createActivityAssignment method invoked");
        log.info("Received request to create bulk activity assignments");
        activityValidator.validateCreateActivityAssignmentRequest(request);
        List<ActivityAssignment> activityAssignments = request.getActivityAssignments();
        int assignmentCount = activityAssignments != null ? activityAssignments.size() : 0;
        log.debug("Processing {} activity assignments", assignmentCount);
        try {
            for (ActivityAssignment activityAssignment : activityAssignments) {
                log.trace("Enriching activity assignment with id: {}", activityAssignment.getId());
                activityEnrichment.enrichActivityAssignmentOnCreate(activityAssignment, request.getRequestInfo());
            }
            log.debug("Pushing activity assignments to topic: {}", activityConfiguration.getCreateActivityAssignmentTopic());
            producer.push(activityConfiguration.getCreateActivityAssignmentTopic(), request);
            log.info("Successfully created {} activity assignments", assignmentCount);

            // One analytics event per staffing row, after the persister push so a failed create
            // publishes nothing (best-effort, never throws).
            activityAnalyticsService.publishAssignmentEvents(request.getRequestInfo(), activityAssignments);

            // Expand the new staffing across the plan activity's facilities. After the enrichment
            // loop above, which rewrites activityId from the UI's activity code to its uuid.
            facilityUserFanoutService.onAssignmentsCreated(request.getRequestInfo(), activityAssignments);
        } catch (Exception exception) {
            log.error("Error occurred while creating activity assignments, count: {}", assignmentCount, exception);
        }

        return activityAssignments;
    }

    public List<ActivityAssignment> unassignActivityAssignment(ActivityAssignmentBulkRequest request) {
        log.trace("unassignActivityAssignment method invoked");
        log.info("Received request to unassign bulk activity assignments");
        activityValidator.validateDeleteActivityAssignmentRequest(request);
        List<ActivityAssignment> activityAssignments = request.getActivityAssignments();
        int assignmentCount = activityAssignments != null ? activityAssignments.size() : 0;
        log.debug("Processing {} activity assignments for unassignment", assignmentCount);
        try {
            for (ActivityAssignment activityAssignment : activityAssignments) {
                log.trace("Unassigning activity assignment with id: {}", activityAssignment.getId());
                activityEnrichment.enrichFieldPlanRequestOnDelete(activityAssignment, request.getRequestInfo());
            }
            log.debug("Pushing unassignment request to topic: {}", activityConfiguration.getUnassignActivityAssignmentTopic());
            producer.push(activityConfiguration.getUnassignActivityAssignmentTopic(), request);
            log.info("Successfully unassigned {} activity assignments", assignmentCount);

            // Revoke from the STORED rows, never from the payload. This is the one assignment
            // endpoint that does not read the database, so trusting the client's assignedTo and
            // fieldPlanId here would let a crafted request revoke somebody else's visibility.
            List<ActivityAssignment> stored = searchAssignedActivity(
                    getSearchActivityAssignmentRequest(activityAssignments, request.getRequestInfo()),
                    activityConfiguration.getMaxLimit(), activityConfiguration.getDefaultOffset(),
                    activityAssignments.get(0).getTenantId(), true, null);
            facilityUserFanoutService.onAssignmentsUnassigned(request.getRequestInfo(), stored);
        } catch (Exception exception) {
            log.error("Error occurred while unassigning activity assignments, count: {}", assignmentCount, exception);
        }

        return activityAssignments;
    }

    /**
     * Turns the Filter sheet's projectIds into a fieldPlanId filter (their installation plans, from
     * field-planner), intersected with any fieldPlanId already in the request. When nothing is left
     * the criteria is marked noProjectMatch so the search returns nothing. Called once per /_search,
     * before both the page and the count queries.
     */
    public void applyProjectFilter(ActivityFacilitySearchRequest request, String urlTenantId) {
        ActivityFacilitySearchCriteria criteria = request != null ? request.getCriteria() : null;
        if (criteria == null || CollectionUtils.isEmpty(criteria.getProjectIds())) {
            return;
        }
        String tenantId = StringUtils.isNotBlank(criteria.getTenantId()) ? criteria.getTenantId() : urlTenantId;
        List<String> projectIds = criteria.getProjectIds().stream().filter(StringUtils::isNotBlank).distinct().toList();
        List<String> fieldPlanIds = projectIds.isEmpty() ? List.of()
                : new ArrayList<>(activityValidator.getFieldPlanIdsByProjectIds(request.getRequestInfo(), projectIds, tenantId));
        if (!CollectionUtils.isEmpty(criteria.getFieldPlanId())) {
            fieldPlanIds.retainAll(criteria.getFieldPlanId());
        }
        log.debug("Project filter {} resolved to {} installation plans", projectIds, fieldPlanIds.size());
        if (fieldPlanIds.isEmpty()) {
            criteria.setNoProjectMatch(true);
        } else {
            criteria.setFieldPlanId(fieldPlanIds);
        }
    }

    public List<ActivityFacility> searchActivityFacility(ActivityFacilitySearchRequest request, Integer limit, Integer offset, String tenantId, Boolean includeDeleted, Long lastChangedSince) {
        return searchActivityFacility(request, limit, offset, tenantId, includeDeleted, lastChangedSince, true);
    }

    /**
     * @param scopeToAssignedUser false for an internal re-read - fetching a row this service is
     *                            about to act on, or checking one exists. Those are not permission
     *                            checks: workflow-v2 authorises the transition. Scoping them would
     *                            turn a missing assignment row into "facility not found" on an
     *                            action the caller is perfectly entitled to perform.
     */
    public List<ActivityFacility> searchActivityFacility(ActivityFacilitySearchRequest request, Integer limit, Integer offset, String tenantId, Boolean includeDeleted, Long lastChangedSince, boolean scopeToAssignedUser) {
        log.trace("searchActivityFacility method invoked with limit: {}, offset: {}, tenantId: {}", limit, offset, tenantId);
        activityValidator.validateSearchActivityRequest(request, limit, offset, tenantId);
        log.debug("Fetching activity facilities from repository");
        List<ActivityFacility> activityFacilities = scopeToAssignedUser
                ? activityFacilityRepository.getActivitiesFacility(request, limit, offset, tenantId, includeDeleted, lastChangedSince)
                : activityFacilityRepository.getActivitiesFacilityUnscoped(request, limit, offset, tenantId, includeDeleted, lastChangedSince);
        markCanActIfScoped(request, activityFacilities, scopeToAssignedUser);
        List<String> fieldPlanIds = activityFacilities.stream()
                .map(ActivityFacility::getFieldPlanId)
                .filter(Objects::nonNull)
                .filter(id -> !id.isEmpty())
                .distinct()
                .toList();
        Map<String, String> pocNumbersByFieldPlanId = activityAssignmentRepository.getFirstPocNumbersByFieldPlanIds(fieldPlanIds);
        Map<String, String> assignedToByFieldPlanId = activityAssignmentRepository.getAssignedToByFieldPlanIdsAndRole(
                fieldPlanIds, INSTALLATION_REPORT_PART_B_EDITOR);
        List<String> partBEditorUserIds = assignedToByFieldPlanId.values().stream()
                .filter(Objects::nonNull)
                .filter(id -> !id.isEmpty())
                .distinct()
                .toList();
        Map<String, String> vendorNameByUserId = fetchVendorNamesByUserIds(partBEditorUserIds, tenantId, request.getRequestInfo());
        Map<String, Boundary> listBlock = boundaryUtil.getBoundaryByCode();
        log.debug("Loaded {} boundaries for enrichment", listBlock.size());
        for (ActivityFacility activityFacility : activityFacilities) {
            log.trace("Enriching activity facility with id: {}", activityFacility.getId());
            activityEnrichment.enrichActivityFacilityOnSearch(request, activityFacility);
            if (activityFacility.getFieldPlan() != null && activityFacility.getFieldPlanId() != null) {
                activityFacility.getFieldPlan().setPocNumber(pocNumbersByFieldPlanId.get(activityFacility.getFieldPlanId()));
            }

            if (activityFacility.getFieldPlanId() != null) {
                String partBEditorUserId = assignedToByFieldPlanId.get(activityFacility.getFieldPlanId());
                if (partBEditorUserId != null) {
                    activityFacility.setStaffVendorName(vendorNameByUserId.get(partBEditorUserId));
                }
            }

            if(activityFacility.getFacility() == null)
                continue;

            Object additionalDetails = activityFacility.getFacility().getAdditionalDetails();
            String boundaryCode = activityFacility.getFacility().getBoundaryCode();
            log.trace("Processing facilityId={} with boundaryCode={}", activityFacility.getFacility().getId(), boundaryCode);

            if (boundaryCode != null) {
                Boundary boundary = listBlock.get(boundaryCode);
                if (boundary != null) {
                    log.debug("Enriching activityFacilityId={} with state={} and district={}", activityFacility.getId(), boundary.getState(), boundary.getDistrict());

                    Object enrichedAdditionalDetails = mergeListIntoAdditionalDetails(additionalDetails, "state", boundary.getState());
                    activityFacility.getFacility().setAdditionalDetails((Map<String, Object>) enrichedAdditionalDetails);

                    additionalDetails = activityFacility.getFacility().getAdditionalDetails();
                    enrichedAdditionalDetails = mergeListIntoAdditionalDetails(additionalDetails, "district", boundary.getDistrict());
                    activityFacility.getFacility().setAdditionalDetails((Map<String, Object>) enrichedAdditionalDetails);
                } else {
                    log.warn("No boundary found for code={} in activityFacilityId={}", boundaryCode, activityFacility.getId());
                }
            }
        }

            return activityFacilities;
    }

    /**
     * The generated installation report (INSTALLATION_REPORT_BOM) of every activity facility of one
     * installation plan that QC SPOC has approved.
     */
    public List<InstallationReportDocument> searchInstallationReportDocumentsByFieldPlanId(RequestInfo requestInfo, String fieldPlanId, String tenantId) {
        log.info("Fetching installation report documents for fieldPlanId: {}", fieldPlanId);
        return collectInstallationReportDocuments(requestInfo, List.of(fieldPlanId), resolveTenantId(tenantId));
    }

    /**
     * Same, for every installation plan of a project: the plans are resolved from field-planner
     * first, then their approved activity facilities are read in one search.
     */
    public List<InstallationReportDocument> searchInstallationReportDocumentsByProjectId(RequestInfo requestInfo, String projectId, String tenantId) {
        log.info("Fetching installation report documents for projectId: {}", projectId);
        String resolvedTenantId = resolveTenantId(tenantId);
        List<String> fieldPlanIds = activityValidator.getFieldPlanIdsByProjectId(requestInfo, projectId, resolvedTenantId);
        if (fieldPlanIds.isEmpty()) {
            log.warn("No installation plan found for projectId: {} - returning no installation report", projectId);
            return Collections.emptyList();
        }
        return collectInstallationReportDocuments(requestInfo, fieldPlanIds, resolvedTenantId);
    }

    private List<InstallationReportDocument> collectInstallationReportDocuments(RequestInfo requestInfo, List<String> fieldPlanIds, String tenantId) {
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder()
                .fieldPlanId(fieldPlanIds)
                .statuses(List.of(APPROVED_BY_QC_SPOC))
                .tenantId(tenantId)
                .build();
        ActivityFacilitySearchRequest searchRequest = ActivityFacilitySearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(criteria)
                .build();

        List<ActivityFacility> activityFacilities = searchActivityFacility(searchRequest,
                activityConfiguration.getMaxLimit(), activityConfiguration.getDefaultOffset(), tenantId, false, null);
        log.debug("Found {} approved activity facilities across {} installation plans",
                activityFacilities != null ? activityFacilities.size() : 0, fieldPlanIds.size());
        if (activityFacilities == null || activityFacilities.isEmpty()) {
            return Collections.emptyList();
        }

        List<InstallationReportDocument> installationReportDocuments = new ArrayList<>();
        for (ActivityFacility activityFacility : activityFacilities) {
            Document report = findLatestInstallationReportDocument(activityFacility, requestInfo);
            if (report == null) {
                // Approved without a generated report: possible for facilities approved before the
                // report was generated backend side. Skipped rather than returned with a null id.
                log.warn("No {} document found for approved activityFacilityId: {}",
                        INSTALLATION_REPORT_BOM_DOCUMENT_TYPE, activityFacility.getId());
                continue;
            }
            installationReportDocuments.add(InstallationReportDocument.builder()
                    .filestoreId(report.getFileStoreId())
                    .facilityName(activityFacility.getFacility() != null
                            ? activityFacility.getFacility().getFacilityName() : null)
                    .projectId(resolveProjectId(activityFacility))
                    .projectName(resolveProjectName(activityFacility))
                    .fieldPlanId(activityFacility.getFieldPlanId())
                    .build());
        }
        log.info("Returning {} installation report documents out of {} approved activity facilities",
                installationReportDocuments.size(), activityFacilities.size());
        return installationReportDocuments;
    }

    /**
     * Approved installation reports (APPROVED_BY_QC_SPOC) matching the technician's download filters,
     * scoped like every activity facility search to the caller's own assignments.
     */
    public int countApprovedInstallationReports(InstallationReportFilterRequest request, String tenantId) {
        String resolvedTenantId = resolveTenantId(tenantId);
        ActivityFacilitySearchCriteria criteria = buildApprovedInstallationReportCriteria(request, resolvedTenantId);
        if (criteria == null) {
            return 0;
        }
        Integer count = countAllFacilityActivities(ActivityFacilitySearchRequest.builder()
                .requestInfo(request.getRequestInfo()).criteria(criteria).build(), resolvedTenantId, null, false);
        return count != null ? count : 0;
    }

    /**
     * The INSTALLATION_REPORT_BOM document of each report _count counts, read page by page up to
     * installation.report.download.max. An approved facility without a generated report is
     * counted in missingReportCount instead of listed.
     */
    public InstallationReportDownloadResponse downloadApprovedInstallationReports(InstallationReportFilterRequest request, String tenantId) {
        String resolvedTenantId = resolveTenantId(tenantId);
        ActivityFacilitySearchCriteria criteria = buildApprovedInstallationReportCriteria(request, resolvedTenantId);
        if (criteria == null) {
            return InstallationReportDownloadResponse.builder().reports(Collections.emptyList()).build();
        }
        ActivityFacilitySearchRequest searchRequest = ActivityFacilitySearchRequest.builder()
                .requestInfo(request.getRequestInfo()).criteria(criteria).build();

        Integer totalCount = countAllFacilityActivities(searchRequest, resolvedTenantId, null, false);
        int total = totalCount != null ? totalCount : 0;
        int max = activityConfiguration.getInstallationReportDownloadMax();
        int pageSize = activityConfiguration.getMaxLimit();

        List<InstallationReportDownloadItem> reports = new ArrayList<>();
        int missing = 0;
        int read = 0;
        while (read < Math.min(total, max)) {
            List<ActivityFacility> page = searchActivityFacility(searchRequest,
                    Math.min(pageSize, max - read), read, resolvedTenantId, false, null);
            if (page == null || page.isEmpty()) {
                break;
            }
            read += page.size();
            for (ActivityFacility activityFacility : page) {
                Document report = findLatestInstallationReportDocument(activityFacility, request.getRequestInfo());
                if (report == null) {
                    log.warn("No {} document found for approved activityFacilityId: {}",
                            INSTALLATION_REPORT_BOM_DOCUMENT_TYPE, activityFacility.getId());
                    missing++;
                    continue;
                }
                reports.add(InstallationReportDownloadItem.builder()
                        .activityFacilityId(activityFacility.getId())
                        .facilityName(activityFacility.getFacility() != null
                                ? activityFacility.getFacility().getFacilityName() : null)
                        .filestoreId(report.getFileStoreId())
                        .projectId(resolveProjectId(activityFacility))
                        .projectName(resolveProjectName(activityFacility))
                        .approvedAt(activityFacility.getCompletedAt())
                        .build());
            }
        }
        log.info("Installation report download: {} reports listed, {} without report, {} matching in total",
                reports.size(), missing, total);
        return InstallationReportDownloadResponse.builder()
                .reports(reports)
                .totalCount(total)
                .missingReportCount(missing)
                .truncated(total > read)
                .build();
    }

    /**
     * Search criteria for approved reports, or null when the projects asked for have no
     * installation plan, so nothing can match. "Approved in" is completed_at: it is set on every
     * workflow transition, so for a row in APPROVED_BY_QC_SPOC it is the approval time.
     */
    ActivityFacilitySearchCriteria buildApprovedInstallationReportCriteria(InstallationReportFilterRequest request, String tenantId) {
        InstallationReportFilterCriteria filters = request.getCriteria() != null
                ? request.getCriteria() : new InstallationReportFilterCriteria();
        if (filters.getApprovedFrom() != null && filters.getApprovedTo() != null
                && filters.getApprovedFrom() > filters.getApprovedTo()) {
            throw new CustomException("INVALID_DATE_RANGE", "approvedFrom must not be after approvedTo");
        }

        List<String> fieldPlanIds = null;
        List<String> projectIds = nonBlank(filters.getProjectIds());
        if (!projectIds.isEmpty()) {
            fieldPlanIds = activityValidator.getFieldPlanIdsByProjectIds(request.getRequestInfo(), projectIds, tenantId);
            if (fieldPlanIds.isEmpty()) {
                log.info("No installation plan found for projectIds: {} - no installation report matches", projectIds);
                return null;
            }
        }
        List<String> districtCodes = nonBlank(filters.getDistrictCodes());

        return ActivityFacilitySearchCriteria.builder()
                .tenantId(tenantId)
                .statuses(List.of(APPROVED_BY_QC_SPOC))
                .fieldPlanId(fieldPlanIds)
                .boundaryCodes(districtCodes.isEmpty() ? null : districtCodes)
                .completedFrom(filters.getApprovedFrom())
                .completedTo(filters.getApprovedTo())
                .build();
    }

    private static List<String> nonBlank(List<String> values) {
        if (values == null) {
            return Collections.emptyList();
        }
        return values.stream().filter(value -> value != null && !value.isBlank()).map(String::trim).distinct().toList();
    }

    /**
     * The most recent INSTALLATION_REPORT_BOM document carried by the activity facility's workflow
     * history. A re-submitted report leaves one such document per submission, and only the last one
     * reflects the facility as approved.
     */
    private Document findLatestInstallationReportDocument(ActivityFacility activityFacility, RequestInfo requestInfo) {
        List<ProcessInstance> processInstances = workflowService.getProcessInstanceById(
                activityFacility.getId(), activityFacility.getTenantId(), requestInfo, activityConfiguration.getMaxLimit());
        if (processInstances == null || processInstances.isEmpty()) {
            return null;
        }

        // Sorted rather than trusting the workflow's own ordering, so "the last one" stays the last
        // one whichever order the search returns.
        List<ProcessInstance> orderedByTime = new ArrayList<>(processInstances);
        orderedByTime.sort(Comparator.comparingLong(ActivityService::processInstanceTime));

        Document latest = null;
        long latestTime = Long.MIN_VALUE;
        for (ProcessInstance processInstance : orderedByTime) {
            if (processInstance.getDocuments() == null) {
                continue;
            }
            long processInstanceTime = processInstanceTime(processInstance);
            for (Document document : processInstance.getDocuments()) {
                if (document == null || document.getFileStoreId() == null
                        || !INSTALLATION_REPORT_BOM_DOCUMENT_TYPE.equalsIgnoreCase(document.getDocumentType())) {
                    continue;
                }
                long documentTime = documentTime(document, processInstanceTime);
                if (documentTime >= latestTime) {
                    latest = document;
                    latestTime = documentTime;
                }
            }
        }
        return latest;
    }

    /* Transition time, falling back on the document's own audit details when the workflow has none. */
    private static long processInstanceTime(ProcessInstance processInstance) {
        if (processInstance.getAuditDetails() == null) {
            return 0L;
        }
        if (processInstance.getAuditDetails().getCreatedTime() != null) {
            return processInstance.getAuditDetails().getCreatedTime();
        }
        return processInstance.getAuditDetails().getLastModifiedTime() != null
                ? processInstance.getAuditDetails().getLastModifiedTime() : 0L;
    }

    private static long documentTime(Document document, long fallback) {
        if (document.getAuditDetails() != null && document.getAuditDetails().getCreatedTime() != null) {
            return document.getAuditDetails().getCreatedTime();
        }
        return fallback;
    }

    private static String resolveProjectId(ActivityFacility activityFacility) {
        FieldPlan fieldPlan = activityFacility.getFieldPlan();
        if (fieldPlan == null) {
            return null;
        }
        if (fieldPlan.getProjectId() != null) {
            return fieldPlan.getProjectId();
        }
        return fieldPlan.getProject() != null ? fieldPlan.getProject().getId() : null;
    }

    /* Carried by the installation plan's project, which field-planner joins on every plan search. */
    private static String resolveProjectName(ActivityFacility activityFacility) {
        FieldPlan fieldPlan = activityFacility.getFieldPlan();
        if (fieldPlan == null || fieldPlan.getProject() == null) {
            return null;
        }
        return fieldPlan.getProject().getName();
    }

    private String resolveTenantId(String tenantId) {
        return (tenantId == null || tenantId.isBlank()) ? activityConfiguration.getTenantId() : tenantId;
    }

    public List<FacilityStatusAgregation> getStatusFacilityAssignmentsAgregation(String fieldPlanId) {
        return activityFacilityRepository.getStatusFacilitiesAgregation(fieldPlanId);
    }

    public List<Transaction> getTransactionsForActivityFacility(List<String> projectIds) {
        if (projectIds == null || projectIds.isEmpty()) return Collections.emptyList();

        String sql = "SELECT id, activity_facility_id, process_instance_id, created_by, last_modified_by, created_time, last_modified_time " +
                "FROM activity_facility_transaction WHERE activity_facility_id = ANY(?)";

        return jdbcTemplate.query(sql, ps -> {
            Array sqlArray = ps.getConnection().createArrayOf("text", projectIds.toArray(new String[0]));
            ps.setArray(1, sqlArray);
        }, (rs, rowNum) -> {
            Transaction transaction = new Transaction();
            transaction.setTransactionId(rs.getString("id"));
            transaction.setActivityFacilityId(rs.getString("activity_facility_id"));
            transaction.setProcessInstanceId(rs.getString("process_instance_id"));
            AuditDetails auditDetails = new AuditDetails();
            auditDetails.setCreatedBy(rs.getString("created_by"));
            auditDetails.setLastModifiedBy(rs.getString("last_modified_by"));
            auditDetails.setCreatedTime(rs.getLong("created_time"));
            auditDetails.setLastModifiedTime(rs.getLong("last_modified_time"));
            transaction.setAuditDetails(auditDetails);
            return transaction;
        });
    }

    public List<Comment> getCommentsForTransaction(List<String> transactionIds) {
        if (transactionIds == null || transactionIds.isEmpty()) return Collections.emptyList();

        String inSql = String.join(",", Collections.nCopies(transactionIds.size(), "?"));
        String sql = "SELECT id, transaction_id, comment_message, asset_type, created_by, last_modified_by, created_time, last_modified_time " +
                "FROM activity_facility_transaction_comment WHERE transaction_id IN (" + inSql + ")";

        return jdbcTemplate.query(sql, transactionIds.toArray(), (rs, rowNum) -> {
            Comment comment = new Comment();
            comment.setCmtId(UUID.fromString(rs.getString("id")));
            comment.setTransactionId(rs.getString("transaction_id"));
            comment.setCmtMsg(rs.getString("comment_message"));
            comment.setAssetType(rs.getString("asset_type"));
            AuditDetails auditDetails = new AuditDetails();
            auditDetails.setCreatedBy(rs.getString("created_by"));
            auditDetails.setLastModifiedBy(rs.getString("last_modified_by"));
            auditDetails.setCreatedTime(rs.getLong("created_time"));
            auditDetails.setLastModifiedTime(rs.getLong("last_modified_time"));
            comment.setAuditDetails(auditDetails);
            return comment;
        });
    }

    public List<ActivityFacility> delete(ActivityFacilityBulkRequest request) {
        log.trace("delete method invoked");
        log.info("Received request to delete bulk activity facilities");
        activityValidator.validateActivityFacilityDeleteRequest(request);
        List<ActivityFacility> validEntities = request.getActivityFacilities();
        int deleteCount = validEntities.size();
        log.debug("Processing {} activity facilities for deletion", deleteCount);

        // Look up and check every row before deleting any, and let a failure reach the caller: the
        // installation plan unlink relies on this to refuse removing a facility whose installation
        // has already started, so a swallowed error would read as a successful removal.
        List<String> ids = validEntities.stream().map(ActivityFacility::getId).distinct().toList();
        ActivityFacilitySearchRequest searchRequest = ActivityFacilitySearchRequest.builder()
                .criteria(ActivityFacilitySearchCriteria.builder()
                        .ids(ids)
                        .tenantId(activityConfiguration.getTenantId())
                        .build())
                .requestInfo(request.getRequestInfo())
                .build();
        // Existence check before a delete, not a listing - unscoped, so a missing
        // assignment row cannot masquerade as "this facility does not exist".
        List<ActivityFacility> fromDb = searchActivityFacility(searchRequest, Math.max(ids.size(), activityConfiguration.getMaxLimit()),
                activityConfiguration.getDefaultOffset(), activityConfiguration.getTenantId(), false, null, false);
        Map<String, ActivityFacility> fromDbById = fromDb == null ? Collections.emptyMap()
                : fromDb.stream().collect(Collectors.toMap(ActivityFacility::getId, af -> af, (a, b) -> a));

        for (ActivityFacility activityFacility : validEntities) {
            ActivityFacility existing = fromDbById.get(activityFacility.getId());
            if (existing == null) {
                log.error("Activity facility not found for deletion, id: {}", activityFacility.getId());
                throw new CustomException("ACTIVITY_FACILITY_DELETE", "Activity Facility ID do not exist: " + activityFacility.getId());
            }
            if (!isRemovableStatus(existing.getStatus())) {
                log.warn("Refusing to delete activity facility {} in status {}", existing.getId(), existing.getStatus());
                throw new CustomException("ACTIVITY_FACILITY_DELETE_NOT_ALLOWED",
                        "Facility " + existing.getFacilityId() + " cannot be removed - installation already in progress (status: " + existing.getStatus() + ")");
            }
        }

        for (ActivityFacility activityFacility : validEntities) {
            activityFacility.setIsDeleted(true);
            activityEnrichment.enrichActivityFacilityRequestOnUpdate(activityFacility, fromDbById.get(activityFacility.getId()), request.getRequestInfo());
        }
        // Once, outside the loop: pushing inside it published the whole N-row request N times.
        log.debug("Pushing delete request to topic: {}", activityConfiguration.getDeleteActivityFacilityTopic());
        producer.push(activityConfiguration.getDeleteActivityFacilityTopic(), request);
        log.info("Successfully marked {} activity facilities as deleted", deleteCount);

        // Drop the facility from every assignee's list. Best-effort: the activity facility itself is
        // already deleted, and a leftover user row only points at a deleted facility.
        try {
            facilityUsersService.softDeleteByActivityFacilityIds(request.getRequestInfo(), ids, activityConfiguration.getTenantId());
        } catch (Exception exception) {
            log.error("Activity facilities {} deleted but their user rows could not be removed", ids, exception);
        }

        return validEntities;
    }

    /**
     * Whether an activity facility can still be removed from its installation plan: only before any
     * installation work has been recorded - scheduled, or assigned to field staff or a field supervisor
     * but nothing submitted yet.
     */
    private static boolean isRemovableStatus(String status) {
        return StringUtils.isBlank(status) || REMOVABLE_ACTIVITY_FACILITY_STATUSES.contains(status.trim().toUpperCase());
    }

    public List<ActivityAssignment> searchAssignedActivity(ActivityAssignmentSearchRequest request, Integer limit, Integer offset, String tenantId, Boolean includeDeleted, Long lastChangedSince) {
        log.trace("searchAssignedActivity method invoked with limit: {}, offset: {}, tenantId: {}", limit, offset, tenantId);
        activityValidator.validateSearchAssignActivityRequest(request, limit, offset, tenantId);
        log.debug("Fetching activity assignments from repository");
        List<ActivityAssignment> activityFacilities = activityAssignmentRepository.getActivitiesAssignment(request, limit, offset, tenantId, includeDeleted, lastChangedSince);
        log.debug("Retrieved {} activity assignments from repository", activityFacilities != null ? activityFacilities.size() : 0);
        for (ActivityAssignment activityAssignment : activityFacilities) {
            log.trace("Enriching activity assignment with id: {}", activityAssignment.getId());
            activityEnrichment.enrichActivityAssignmentOnSearch(request.getRequestInfo(), activityAssignment);
            List<FacilityStatusAgregation> statusAgregations = getStatusFacilityAssignmentsAgregation(activityAssignment.getFieldPlanId());
            if (statusAgregations != null) {
                log.debug("Adding status aggregation for fieldPlanId: {}", activityAssignment.getFieldPlanId());
                Object enrichedAdditionalDetails = mergeListIntoAdditionalDetails(activityAssignment.getAdditionalDetails(), "statusAgregation", statusAgregations);
                activityAssignment.setAdditionalDetails((Map<String, Object>) enrichedAdditionalDetails);
            }
        }
        return activityFacilities;
    }

    public FacilityStatusWrapper updateFacilityWorkflow(FacilityWorkflowRequest request) throws Exception {
        return updateFacilityWorkflow(request, activityAnalyticsService.newContext());
    }

    /**
     * @param analyticsContext memo for the analytics MDMS + localization lookups, shared across a
     *                         whole bulk workflow update so those calls are made once per request
     *                         rather than once per activity facility
     */
    private FacilityStatusWrapper updateFacilityWorkflow(FacilityWorkflowRequest request,
                                                         ActivityAnalyticsService.AnalyticsContext analyticsContext) throws Exception {
        log.trace("updateFacilityWorkflow method invoked for activityFacilityId: {}", request.getActivityFacilityId());
        log.info("Updating workflow for activity facility: {}, action: {}", request.getActivityFacilityId(), request.getWorkflow().getAction());
        // 1. Fetch the existing facility
        ActivityFacilitySearchCriteria searchCriteria = ActivityFacilitySearchCriteria.builder()
                .ids(List.of(request.getActivityFacilityId()))
                .tenantId(activityConfiguration.getTenantId())
                .build();

        ActivityFacilitySearchRequest searchRequest = ActivityFacilitySearchRequest.builder()
                .criteria(searchCriteria)
                .requestInfo(request.getRequestInfo())
                .build();

        log.debug("Fetching existing activity facility for workflow update");
        // Unscoped: this re-read feeds a workflow transition that workflow-v2 authorises on its
        // own. Scoping it would turn a missing assignment row into FACILITY_NOT_FOUND on an
        // approve the reviewer is entitled to make - a far worse failure than a short worklist.
        List<ActivityFacility> activityFacilities = searchActivityFacility(searchRequest, activityConfiguration.getMaxLimit(), activityConfiguration.getDefaultOffset(),
                activityConfiguration.getTenantId(), false, null, false);

        if (activityFacilities == null || activityFacilities.isEmpty()) {
            log.error("Activity facility not found for workflow update, id: {}", request.getActivityFacilityId());
            throw new CustomException("FACILITY_NOT_FOUND", "Activity Facility not found with ID: " + request.getActivityFacilityId());
        }

        ActivityFacility existingActivityFacitlity = activityFacilities.get(0);
        // Captured before step 3 overwrites it with the post-transition state: analytics needs the
        // state the action fired FROM to tell a submission apart from a re-submission.
        String priorStatus = existingActivityFacitlity.getStatus();

        // workflow-v2 checks the caller's role, never whether they are the assigned reviewer.
        reviewerActionGuard.requireAssignedReviewer(request.getRequestInfo(), existingActivityFacitlity,
                request.getWorkflow().getAction());

        // Stored before the PDF is generated so the report header can print it; persisted with the
        // rest of additionalDetails in step 6.
        storeInvoiceNumber(request.getInvoiceNumber(), existingActivityFacitlity);

        // On every (re)submission, the BOM installation report PDF is regenerated and attached to
        // the workflow's documents BEFORE the transition call - that call is the only place
        // documents travel to workflow-v2. Regenerating every time (rather than skipping when one
        // is already present) is required so project_date and any BOM/serial-number changes stay
        // current across a reject-then-resubmit cycle.
        ActivityFacilityReportVersion reportSnapshot = null;
        if ("SUBMIT_REPORT_A".equalsIgnoreCase(request.getWorkflow().getAction()) || "SUBMIT_REPORT_B".equalsIgnoreCase(request.getWorkflow().getAction())) {
            reportSnapshot = attachBomInstallationReportDocument(request, existingActivityFacitlity);
        }

        // 2. Call workflow transition
        ProcessInstance updatedWorkflow;
        try {
            log.debug("Transitioning workflow with action: {}", request.getWorkflow().getAction());
            updatedWorkflow = workflowService.transitionWorkflow(
                    existingActivityFacitlity,
                    request.getWorkflow().getAction(),
                    request.getWorkflow().getDocuments(),
                    request.getRequestInfo(),
                    request.getWorkflow().getComments()
            );
            log.debug("Workflow transition successful, new state: {}", updatedWorkflow.getState() != null ? updatedWorkflow.getState().getState() : "null");
        } catch (Exception e) {
            log.error("Failed to transition workflow for activity facility: {}, action: {}", request.getActivityFacilityId(), request.getWorkflow().getAction(), e);
            throw new CustomException("WORKFLOW_TRANSITION_FAILED",
                    "Failed to transition workflow for facility: " + request.getActivityFacilityId());
        }

        // Only now: a failed transition must not leave a version that was never submitted.
        reportVersionService.publish(reportSnapshot, updatedWorkflow);

        if(request.getTransactions() != null && !request.getTransactions().isEmpty()) {
            log.debug("Processing {} transactions for workflow update", request.getTransactions().size());
            handleTransactionsAndComment(request, updatedWorkflow);
        }

        // 3. Inject workflow status into activity facility
        existingActivityFacitlity.setStatus(updatedWorkflow.getState().getState());
        log.debug("Updated activity facility status to: {}", updatedWorkflow.getState().getState());

        // 4. Create a new Activity Instance instance with enriched additionalDetails
        ActivityFacility updatedActivityFacility = ActivityFacility.builder()
                .id(existingActivityFacitlity.getId())
                .tenantId(existingActivityFacitlity.getTenantId())
                .activityId(existingActivityFacitlity.getActivityId())
                .facilityId(existingActivityFacitlity.getFacilityId())
                .fieldPlanId(existingActivityFacitlity.getFieldPlanId())
                .status(existingActivityFacitlity.getStatus())
                .assignedUser(existingActivityFacitlity.getAssignedUser())
                .activatedAt(existingActivityFacitlity.getActivatedAt())
                .completedAt(System.currentTimeMillis())
                .scheduledAt(existingActivityFacitlity.getScheduledAt())
                .additionalDetails(existingActivityFacitlity.getAdditionalDetails())
                .build();

        // 5. Create project request wrapper
        ActivityFacilityBulkRequest enrichedRequest = ActivityFacilityBulkRequest.builder()
                .requestInfo(request.getRequestInfo())
                .activityFacilities(List.of(updatedActivityFacility))
                .build();

        // 6. Perform enriched update using standard handler
        log.debug("Updating activity facility after workflow transition");
        handleUpdateActivityFacility(enrichedRequest, updatedActivityFacility, existingActivityFacitlity);

        // Step 7: After successful workflow transition, if action is APPROVED_BY_QC_SPOC
        if ("APPROVE".equalsIgnoreCase(request.getWorkflow().getAction())) {
            log.info("Processing approval side effects for activity facility: {}", existingActivityFacitlity.getId());
            // once facility is fetched we need to fetch assets for that facility
            String activityFacilityId = existingActivityFacitlity.getId();
            if (activityFacilityId != null) {
                updateAssetsForFacility(existingActivityFacitlity, request.getRequestInfo(), activityFacilityId);
                // Step 8: Trigger installation completion side effects (Asset AMC creation and visit generation)
                triggerInstallationCompletionSideEffects(existingActivityFacitlity, request.getRequestInfo(), activityFacilityId);
                // Step 9: Mark facility as ONM ready
                markFacilityOnmReady(existingActivityFacitlity, request.getRequestInfo());
                // Step 10: Add facility to jurisdiction of COMPLAINT_RESOLVER in the same organisation
                addFacilityToComplaintResolverJurisdiction(existingActivityFacitlity, request.getRequestInfo());
            }
        }

        // Step 11: One analytics event per transition — installation report submitted / re-submitted /
        // approved / rejected / flagged, driven by the action + priorStatus (best-effort, never
        // throws). Sits here rather than in the controller so the bulk endpoint, which loops over
        // this method, is instrumented too.
        activityAnalyticsService.publishWorkflowEvent(request.getRequestInfo(), existingActivityFacitlity,
                request.getWorkflow().getAction(), priorStatus, analyticsContext);

        log.info("Workflow update completed for activity facility: {}, new status: {}", request.getActivityFacilityId(), updatedWorkflow.getState().getState());
        return new FacilityStatusWrapper(updatedActivityFacility, updatedWorkflow.getState().getState(), null, null);
    }

    /**
     * Puts the manufacturer invoice number on the activity facility's additionalDetails under
     * {@code invoiceNumber}. A null or blank value leaves any previously stored number untouched.
     */
    static void storeInvoiceNumber(String invoiceNumber, ActivityFacility activityFacility) {
        if (invoiceNumber == null || invoiceNumber.isBlank()) {
            return;
        }
        Map<String, Object> additionalDetails = activityFacility.getAdditionalDetails() != null
                ? new HashMap<>(activityFacility.getAdditionalDetails())
                : new HashMap<>();
        additionalDetails.put(BomPdfService.INVOICE_NUMBER_KEY, invoiceNumber.trim());
        activityFacility.setAdditionalDetails(additionalDetails);
    }

    /**
     * Drops any INSTALLATION_REPORT_BOM document already on the workflow - carried over from an
     * earlier submission - so a regenerated report never ends up duplicated alongside the stale one.
     */
    private void removeExistingBomInstallationReportDocument(Workflow workflow) {
        List<Document> documents = workflow.getDocuments();
        if (documents == null || documents.isEmpty()) {
            return;
        }
        documents.removeIf(document -> document != null
                && INSTALLATION_REPORT_BOM_DOCUMENT_TYPE.equalsIgnoreCase(document.getDocumentType()));
    }

    /** @return the snapshot of the submitted report, to publish once the transition succeeds; may be null */
    private ActivityFacilityReportVersion attachBomInstallationReportDocument(FacilityWorkflowRequest request, ActivityFacility activityFacility) {
        log.trace("Entering attachBomInstallationReportDocument method for activityFacilityId: {}", activityFacility.getId());
        // Regenerate on every (re)submission so project_date and any BOM/serial-number changes stay
        // current - drop any stale BOM report document before generating the fresh one.
        removeExistingBomInstallationReportDocument(request.getWorkflow());
        // Read before addDocumentsItem below, so the report never carries its own previous output.
        List<Document> workflowDocuments = request.getWorkflow().getDocuments();
        InstallationReportPdf report = bomPdfService.generateInstallationReport(request.getRequestInfo(), activityFacility, workflowDocuments);
        ActivityFacilityReportVersion reportSnapshot = reportVersionService.buildSnapshot(request.getRequestInfo(),
                activityFacility, request.getWorkflow().getAction(), report, workflowDocuments);
        AuditDetails auditDetails = activityServiceUtil.getAuditDetails(request.getRequestInfo().getUserInfo().getUuid(), null, true);

        Document pdfDocument = Document.builder()
                .documentType(INSTALLATION_REPORT_BOM_DOCUMENT_TYPE)
                .fileStoreId(report.fileStoreId())
                .documentUid("BOM-" + activityFacility.getId() + "-" + System.currentTimeMillis())
                .auditDetails(auditDetails)
                .build();

        request.getWorkflow().addDocumentsItem(pdfDocument);
        log.info("BOM installation report document attached to workflow for activityFacilityId: {}", activityFacility.getId());
        return reportSnapshot;
    }

    private void handleTransactionsAndComment(FacilityWorkflowRequest request, ProcessInstance updatedWorkflow) {
        for(Transaction transaction: request.getTransactions()) {
            transaction.setProcessInstanceId(updatedWorkflow.getId());
            String userUUID = request.getRequestInfo().getUserInfo().getUuid();
            transaction.setActivityFacilityId(request.getActivityFacilityId());
            transaction.setAuditDetails(activityServiceUtil.getAuditDetails(userUUID, null, true));
            if(transaction.getTransactionId() == null || transaction.getTransactionId().isEmpty()) {
                transaction.setTransactionId(UUID.randomUUID().toString());
            }
            if(transaction.getComments() != null) handleCommentUpdate(transaction.getComments(), transaction.getTransactionId(), userUUID);
        }
        handleTransactionUpdate(request.getTransactions());
    }

    public void handleCommentUpdate(List<Comment> comments, String txId, String uuid) {
        comments.forEach(comment -> {
            comment.setAuditDetails(activityServiceUtil.getAuditDetails(uuid, null, true));
            if (comment.getCmtId() == null) {
                comment.setCmtId(UUID.randomUUID());
            }
            comment.setTransactionId(txId);
        });

        producer.push(activityConfiguration.getCommentPersistTopic(), new CommentRequest(comments));
    }

    private void handleTransactionUpdate(List<Transaction> transactions) {
        producer.push(activityConfiguration.getTransactionPersistTopic(), new TransactionRequest(transactions));
    }

    /**
     * Mark the underlying facility record as ONM ready (is_onm_ready = true) after installation approval.
     * Flow:
     *  - Fetch facility by facilityId using facility-service V2 search
     *  - Call facility-service update API to set is_onm_ready = true
     */
    private void markFacilityOnmReady(ActivityFacility activityFacility, RequestInfo requestInfo) {
        String facilityId = activityFacility.getFacilityId();
        try {
            if (facilityId == null || facilityId.isEmpty()) {
                log.warn("Cannot mark facility ONM ready: facilityId is null for activityFacility {}", activityFacility.getId());
                return;
            }

            Facility facility = activityValidator.getFacilityById(facilityId);
            if (facility == null) {
                log.warn("Facility not found in facility-service for facilityId {}. Skipping ONM ready update.", facilityId);
                return;
            }

            facility.setIsOnmReady(Boolean.TRUE);

            // Ensure roles list exists
            if (requestInfo.getUserInfo().getRoles() == null) {
                requestInfo.getUserInfo().setRoles(new ArrayList<>());
            }

            // Optionally guard against duplicates if needed
            boolean hasSystemUser = requestInfo.getUserInfo().getRoles().stream()
                    .anyMatch(r -> "SYSTEM_USER".equals(r.getCode()));
            if (!hasSystemUser) {
                requestInfo.getUserInfo().getRoles().add(
                        Role.builder()
                                .name("System User")
                                .code("SYSTEM_USER")
                                .tenantId("in")
                                .build()
                );
            }

            Map<String, Object> updateRequest = new HashMap<>();
            updateRequest.put("RequestInfo", requestInfo);
            updateRequest.put("FacilityUpdate", facility);

            String url = activityConfiguration.getFacilityServiceHost()
                    + activityConfiguration.getFacilityServiceUpdateUrl();

            log.info("Marking facility as ONM ready, facilityId: {}, activityFacilityId: {}", facilityId, activityFacility.getId());
            log.debug("Calling facility service update endpoint: {}", url);
            serviceRequest.fetchResult(new StringBuilder(url), updateRequest);
            log.debug("Successfully marked facility as ONM ready, facilityId: {}", facilityId);
        } catch (Exception e) {
            log.error("Failed to mark facility ONM ready, facilityId: {}, activityFacilityId: {}", facilityId, activityFacility.getId(), e);
        }
    }

    private void updateAssetsForFacility(ActivityFacility activityFacility, RequestInfo requestInfo, String facilityId) throws CustomException {
        log.trace("updateAssetsForFacility method invoked for activityFacilityId: {}, facilityId: {}", activityFacility.getId(), facilityId);
        log.debug("Searching assets for facility: {}", facilityId);
        AssetSearchCriteria assetSearchCriteria = AssetSearchCriteria.builder()
                .activityFacilityID(facilityId)
                .tenantId(activityFacility.getTenantId())
                .build();

        AssetSearchRequest assetSearchRequest = AssetSearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(assetSearchCriteria)
                .build();

        StringBuilder assetSearchUri = new StringBuilder(activityConfiguration.getAssetHost())
                .append(activityConfiguration.getAssetSearchUrl());

        try {
            List<Asset> assets = serviceRequest.fetchResult(assetSearchUri, assetSearchRequest, new TypeReference<List<Asset>>() {});
            int assetCount = assets != null ? assets.size() : 0;
            log.debug("Found {} assets for facility: {}", assetCount, facilityId);
            if (assets != null && !assets.isEmpty()) {
                for (Asset asset : assets) {
                    log.trace("Updating operational status for asset: {}", asset.getAssetId());
                    updateAssetOperationalStatus(asset, requestInfo);
                }
                log.info("Successfully updated operational status for {} assets", assetCount);
            } else {
                log.debug("No assets found for facility: {}", facilityId);
            }
        } catch (ServiceCallException e) {
            log.error("Service call failed while processing assets, activityFacilityId: {}, facilityId: {}", activityFacility.getId(), facilityId, e);
            throw new CustomException("ASSET_UPDATE_FAILED", "Failed to update asset operational status");
        } catch (Exception e) {
            log.error("Unexpected error while processing assets, activityFacilityId: {}, facilityId: {}", activityFacility.getId(), facilityId, e);
            throw new CustomException("ASSET_PROCESSING_ERROR", "An error occurred while processing assets");
        }
    }

    private void updateAssetOperationalStatus(Asset asset, RequestInfo requestInfo) {
        log.trace("updateAssetOperationalStatus method invoked for assetId: {}", asset.getAssetId());
        try {
            asset.setIsOperational(true);

            String assetUpdateEndpoint = activityConfiguration.getAssetHost() +
                    activityConfiguration.getAssetUpdateUrl();

            StringBuilder assetUpdateUri = new StringBuilder(assetUpdateEndpoint);
            assetUpdateUri.append("?assetID=").append(asset.getAssetId());

            AssetCreate assetCreate = AssetCreate.builder()
                    .asset(asset)
                    .build();

            AssetCreateRequest createRequest = AssetCreateRequest.builder()
                    .requestInfo(requestInfo)
                    .assetDetail(assetCreate)
                    .build();

            log.debug("Updating asset operational status, assetId: {}", asset.getAssetId());
            serviceRequest.fetchResult(assetUpdateUri, createRequest);
            log.debug("Successfully updated asset operational status, assetId: {}", asset.getAssetId());
        } catch (Exception e) {
            log.error("Failed to update asset operational status, assetId: {}", asset.getAssetId(), e);
        }
    }

    public Map<String, Object> updateBulkActivityFacilityWorkflow(FacilityBulkApproveRequest facilityBulkApproveRequest) throws Exception {
        log.trace("updateBulkActivityFacilityWorkflow method invoked, isAllSelected: {}", facilityBulkApproveRequest.getIsAllSelected());
        log.info("Starting bulk workflow update, isAllSelected: {}", facilityBulkApproveRequest.getIsAllSelected());
        List<String> activityFacilityIds = new ArrayList<>();
        int totalActivityFacilities = 0;
        int finalActivityFacilities = 0;

        if (facilityBulkApproveRequest.getIsAllSelected()) {
            log.debug("Processing all selected activity facilities with filters");
            // Case 1: Search all activityFacilitiesList using filters
            if(facilityBulkApproveRequest.getFilters() == null){
                throw new CustomException("INVALID_REQUEST", "Filters are required when isAllSelected is true");
            }

            ActivityFacilitySearchCriteria searchCriteria = facilityBulkApproveRequest.getFilters().getSearchCriteria();
            searchCriteria.setTenantId(activityConfiguration.getTenantId());

            ActivityFacilitySearchRequest searchRequest = ActivityFacilitySearchRequest.builder()
                    .criteria(searchCriteria)
                    .requestInfo(facilityBulkApproveRequest.getRequestInfo())
                    .build();

            List<ActivityFacility> activityFacilities = searchActivityFacility(searchRequest, activityConfiguration.getMaxLimit(), activityConfiguration.getDefaultOffset(),
                    activityConfiguration.getTenantId(), false, null);
            totalActivityFacilities = countAllFacilityActivities(searchRequest, activityConfiguration.getTenantId(), null, null);

            //             // only those activity facilities whose status is SUBMITTED_BY_SUPERVISOR
            List<ActivityFacility> activityFacilitiesList = activityFacilities.stream().filter(this::hasSubmittedBySupervisorStatus).toList();
            activityFacilitiesList = onlyActionableByCaller(facilityBulkApproveRequest, activityFacilitiesList);
            log.debug("Filtered {} activity facilities with SUBMITTED_BY_SUPERVISOR status from {} total", activityFacilitiesList.size(), activityFacilities.size());

            finalActivityFacilities = activityFacilitiesList.size();
            activityFacilityIds = activityFacilitiesList.stream().map(ActivityFacility::getId).collect(Collectors.toList());
        } else {
            // Case 2: Use provided activity facility IDs
            if (facilityBulkApproveRequest.getActivityFacilityIds() != null && !facilityBulkApproveRequest.getActivityFacilityIds().isEmpty()) {
                activityFacilityIds = facilityBulkApproveRequest.getActivityFacilityIds();
                totalActivityFacilities = activityFacilityIds.size();
                log.debug("Processing {} provided activity facility IDs", totalActivityFacilities);
            } else {
                log.error("Activity facility IDs are required when isAllSelected is false");
                throw new CustomException("INVALID_REQUEST", "activity facility IDs are required when isAllSelected is false");
            }
        }
        Map<String, Object> result = new HashMap<>();
        // Validate that we have projects to process
        if (activityFacilityIds.isEmpty()) {
            log.warn("No activity facilities to process for bulk workflow update");
            result.put("failedActivityFacilitiesIDs", new ArrayList<>());
            result.put("succeededActivityFacilitiesIDs", new ArrayList<>());
            result.put("totalActivityFacilties", 0);
            return result;
        }

        // Update workflow for all project IDs
        log.info("Starting bulk workflow update for {} activity facilities", activityFacilityIds.size());
        List<String> failedActivityFacilityIDs = new ArrayList<>();
        List<String> succeededActivityFacilityIDs = new ArrayList<>();
        // One analytics memo for the whole batch: the MDMS masters are fetched once and each state
        // is localized once, instead of once per activity facility in the loop below.
        ActivityAnalyticsService.AnalyticsContext analyticsContext = activityAnalyticsService.newContext();
        for (String activityFacilityId : activityFacilityIds) {
            try {
                log.trace("Processing workflow update for activity facility: {}", activityFacilityId);
                FacilityWorkflowRequest workflowRequest = FacilityWorkflowRequest.builder()
                        .requestInfo(facilityBulkApproveRequest.getRequestInfo())
                        .activityFacilityId(activityFacilityId)
                        .workflow(facilityBulkApproveRequest.getWorkflow())
                        .build();

                FacilityStatusWrapper updatedProject = updateFacilityWorkflow(workflowRequest, analyticsContext);
                log.debug("Successfully updated workflow for activity facility: {}", activityFacilityId);
                succeededActivityFacilityIDs.add(activityFacilityId);
            } catch (Exception e) {
                log.error("Failed to update workflow for activity facility: {}", activityFacilityId, e);
                failedActivityFacilityIDs.add(activityFacilityId);
            }
        }
        log.info("Bulk workflow update completed. Succeeded: {}, Failed: {}", succeededActivityFacilityIDs.size(), failedActivityFacilityIDs.size());

        result.put("failedActivityFacilityIDs", failedActivityFacilityIDs);
        result.put("succeededActivityFacilityIDs", succeededActivityFacilityIDs);
        if(facilityBulkApproveRequest.getIsAllSelected() && finalActivityFacilities > 0) {
            result.put("totalActivityFacilities", finalActivityFacilities);
        } else {
            result.put("totalActivityFacilities", totalActivityFacilities);
        }
        return result;
    }

    /**
     * Internal re-reads skip {@code canAct}: they are not shown to anyone, and the write path asks
     * the guard itself.
     */
    private void markCanActIfScoped(ActivityFacilitySearchRequest request, List<ActivityFacility> activityFacilities, boolean scoped) {
        if (scoped) {
            reviewerActionGuard.markCanAct(request.getRequestInfo(), activityFacilities);
        }
    }

    /**
     * "Select all" means all of the caller's own: a project manager who can see more must not
     * approve it. Only reviewer actions are narrowed; any other action keeps the whole list.
     */
    private List<ActivityFacility> onlyActionableByCaller(FacilityBulkApproveRequest request, List<ActivityFacility> facilities) {
        if (!reviewerActionGuard.isReviewerAction(request.getWorkflow().getAction())) {
            return facilities;
        }
        return facilities.stream().filter(f -> Boolean.TRUE.equals(f.getCanAct())).toList();
    }

    private boolean hasSubmittedBySupervisorStatus(ActivityFacility activityFacility) {
        String activityFacilityStatus = activityFacility.getStatus();
        return activityFacilityStatus != null && SUBMITTED_BY_SUPERVISOR.equals(activityFacilityStatus);
    }

    public Integer countAllFacilityActivities(ActivityFacilitySearchRequest request, String tenantId, Long lastChangedSince, Boolean includeDeleted) {
        return activityFacilityRepository.getActivitiesFacilityCount(request, tenantId, lastChangedSince, includeDeleted);
    }

    public Integer countAllAssignedActivities(ActivityAssignmentSearchRequest request, String tenantId, Long lastChangedSince, Boolean includeDeleted) {
        return activityAssignmentRepository.getActivitiesCount(request, tenantId, lastChangedSince, includeDeleted);
    }

    public ActivityFacilityBulkRequest updateActivityFacility(ActivityFacilityBulkRequest request) {
        log.trace("updateActivityFacility method invoked");
        int facilityCount = request.getActivityFacilities() != null ? request.getActivityFacilities().size() : 0;
        log.info("Received request to update {} activity facilities", facilityCount);
        /*
         * Validate the update activity request
         */
        activityValidator.validateCreateActivityFacilityRequest(request);
        log.debug("Activity facility update request validated");

        /*
         * Search for installation plan based on installation plan IDs provided in the request
         */
        log.debug("Fetching existing activity facilities from database");
        // Unscoped: fetching the stored rows to merge an update onto, not a listing.
        List<ActivityFacility> activityFacilityListFromDB = searchActivityFacility(
                getSearchActivityFacilityRequest(request.getActivityFacilities(), request.getRequestInfo()),
                activityConfiguration.getMaxLimit(), activityConfiguration.getDefaultOffset(),
                request.getActivityFacilities().get(0).getTenantId(), false, null, false);
        log.debug("Retrieved {} activity facilities from database for update", activityFacilityListFromDB != null ? activityFacilityListFromDB.size() : 0);

        /*
         * Validate the update installation plan request against the installation plans fetched from the database
         */
        activityValidator.validateUpdateAgainstDB(request.getActivityFacilities(), activityFacilityListFromDB);

        /*
         * Process each project in the update request
         */
        for (ActivityFacility activityFacility : request.getActivityFacilities()) {
            processActivityFacilityUpdate(request, activityFacility, activityFacilityListFromDB);
        }

        return request;
    }

    public ActivityAssignmentBulkRequest updateActivityAssignment(ActivityAssignmentBulkRequest request) {
        log.trace("updateActivityAssignment method invoked");
        int assignmentCount = request.getActivityAssignments() != null ? request.getActivityAssignments().size() : 0;
        log.info("Received request to update {} activity assignments", assignmentCount);
        /*
         * Validate the update activity request
         */
        activityValidator.validateUpdateActivityAssignment(request);
        log.debug("Activity assignment update request validated");

        /*
         * Search for installation plan based on installation plan IDs provided in the request
         */
        log.debug("Fetching existing activity assignments from database");
        List<ActivityAssignment> activityAssignmentListFromDB = searchAssignedActivity(
                getSearchActivityAssignmentRequest(request.getActivityAssignments(), request.getRequestInfo()),
                activityConfiguration.getMaxLimit(), activityConfiguration.getDefaultOffset(),
                request.getActivityAssignments().get(0).getTenantId(), false, null);
        log.debug("Retrieved {} activity assignments from database for update", activityAssignmentListFromDB != null ? activityAssignmentListFromDB.size() : 0);

        /*
         * Validate the update installation plan request against the installation plans fetched from the database
         */
        activityValidator.validateUpdateActivityAssignmentAgainstDB(request.getActivityAssignments(), activityAssignmentListFromDB);

        /*
         * Process each project in the update request
         */
        List<ActivityFacilityUserFanoutService.AssignmentChange> changes = new ArrayList<>();
        for (ActivityAssignment activityAssignment : request.getActivityAssignments()) {
            changes.add(new ActivityFacilityUserFanoutService.AssignmentChange(
                    findActivityAssignmentById(String.valueOf(activityAssignment.getId()), activityAssignmentListFromDB),
                    activityAssignment));
            processActivityAssignmentUpdate(request, activityAssignment, activityAssignmentListFromDB);
        }

        // One fan-out for the whole batch. Most of these are no-ops: the staffing screen replays
        // every saved row on each save, and the fan-out drops anything whose user and role are
        // unchanged.
        facilityUserFanoutService.onAssignmentsUpdated(request.getRequestInfo(), changes);

        return request;
    }

    private ActivityFacilitySearchRequest getSearchActivityFacilityRequest(List<ActivityFacility> activityFacilities, RequestInfo requestInfo) {
        List<String> activityFacilityIds = activityFacilities.stream().map(ActivityFacility::getId).toList();
        ActivityFacilitySearchCriteria criteria = ActivityFacilitySearchCriteria.builder().ids(activityFacilityIds).tenantId(activityFacilities.get(0).getTenantId()).build();
        return ActivityFacilitySearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(criteria)
                .build();
    }

    private ActivityAssignmentSearchRequest getSearchActivityAssignmentRequest(List<ActivityAssignment> activityAssignments, RequestInfo requestInfo) {
        List<String> activityAssignmentIds = activityAssignments.stream().map(ActivityAssignment::getId).toList();
        ActivityAssignmentSearchCriteria criteria = ActivityAssignmentSearchCriteria.builder().ids(activityAssignmentIds).tenantId(activityAssignments.get(0).getTenantId()).build();
        return ActivityAssignmentSearchRequest.builder()
                .requestInfo(requestInfo)
                .criteria(criteria)
                .build();
    }

    private void processActivityFacilityUpdate(ActivityFacilityBulkRequest request, ActivityFacility activityFacility, List<ActivityFacility> activityFacilityListFromDB) {
        /*
         * Convert activity facility ID to string for comparison
         */
        String activityFacilityId = String.valueOf(activityFacility.getId());

        /*
         * Find the activity from the database that matches the current project ID
         */
        ActivityFacility activityFacilityFromDB = findActivityFacilityById(activityFacilityId, activityFacilityListFromDB);

        if (activityFacilityFromDB != null) {
            /*
             * Merge additional details of the project from the request and project from DB
             */
            activityServiceUtil.mergeAdditionalDetails(activityFacility, activityFacilityFromDB);

            handleUpdateActivityFacility(request, activityFacility, activityFacilityFromDB);

        }
    }

    private void processActivityAssignmentUpdate(ActivityAssignmentBulkRequest request, ActivityAssignment activityAssignment, List<ActivityAssignment> activityAssignmentListFromDB) {
        /*
         * Convert activity facility ID to string for comparison
         */
        String activityFacilityId = String.valueOf(activityAssignment.getId());

        /*
         * Find the activity from the database that matches the current project ID
         */
        ActivityAssignment activityAssignmentFromDB = findActivityAssignmentById(activityFacilityId, activityAssignmentListFromDB);

        if (activityAssignmentFromDB != null) {
            /*
             * Merge additional details of the project from the request and project from DB
             */
            activityServiceUtil.mergeActivityAssignmentAdditionalDetails(activityAssignment, activityAssignmentFromDB);

            handleUpdateActivityAssignment(request, activityAssignment, activityAssignmentFromDB);

        }
    }

    private void handleUpdateActivityFacility(ActivityFacilityBulkRequest request, ActivityFacility activityFacility, ActivityFacility activityFacilityFromDB) {

        /*
         * Ensure that no other properties are being updated besides the assignedUser, status, conditionsMet, additionalDetails
         */
        ActivitySearchCriteria criteria = ActivitySearchCriteria.builder().ids(List.of(activityFacility.getActivityId())).build();
        Activity existingActivity = activityFacilityRepository.getActivityObject(criteria);
        activityFacility.setActivityId(existingActivity.getId());
        if (!isValidCascadingUpdateActivityFacility(activityFacilityFromDB, activityFacility)) {
            throw new CustomException(
                    "ACTIVITY_CASCADE_UPDATE_ERROR",
                    "Can only update Activity facility dates, geographyDetails and additional details if cascade Installation Plan date update true"
            );
        }

        /*
         * Update lastModifiedTime and lastModifiedBy for the activity
         */
        activityEnrichment.enrichActivityFacilityRequestOnUpdate(activityFacility, activityFacilityFromDB, request.getRequestInfo());

        /*
         * Check and enrich cascading project dates and push the update to the message broker
         */
        producer.push(activityConfiguration.getUpdateActivityFacilityTopic(), request);
    }

    private void handleUpdateActivityAssignment(ActivityAssignmentBulkRequest request, ActivityAssignment activityAssignment, ActivityAssignment activityAssignmentFromDB) {

        /*
         * Ensure that no other properties are being updated besides the start and end dates
         */
        if (!isValidCascadingUpdateActivityAssignment(activityAssignmentFromDB, activityAssignment)) {
            throw new CustomException(
                    "ACTIVITY_CASCADE_UPDATE_ERROR",
                    "Can only update Activity facility dates, geographyDetails and additional details if cascade Installation Plan date update true"
            );
        }

        /*
         * Update lastModifiedTime and lastModifiedBy for the activity
         */
        activityEnrichment.enrichActivityAssignmentRequestOnUpdate(activityAssignment, activityAssignmentFromDB, request.getRequestInfo());

        /*
         * Check and enrich cascading project dates and push the update to the message broker
         */
        producer.push(activityConfiguration.getUpdateActivityAssignmentTopic(), request);
    }


    private boolean isValidCascadingUpdateActivityFacility(ActivityFacility activityFacilityFromDB, ActivityFacility activityFacility) {
        // Check if only allowed fields are being updated
        return Objects.equals(activityFacilityFromDB.getId(), activityFacility.getId()) &&
                Objects.equals(activityFacilityFromDB.getTenantId(), activityFacility.getTenantId()) &&
                Objects.equals(activityFacilityFromDB.getActivityId(), activityFacility.getActivityId()) &&
                Objects.equals(activityFacilityFromDB.getFacilityId(), activityFacility.getFacilityId());
        // Note: We allow assignedUser, status, conditionsMet, additionalDetails to be different
    }

    private boolean isValidCascadingUpdateActivityAssignment(ActivityAssignment activityAssignmentFromDB, ActivityAssignment activityAssignment) {
        // Check if only allowed fields are being updated
        return Objects.equals(activityAssignmentFromDB.getId(), activityAssignment.getId()) &&
                Objects.equals(activityAssignmentFromDB.getTenantId(), activityAssignment.getTenantId()) &&
                Objects.equals(activityAssignmentFromDB.getActivityId(), activityAssignment.getActivityId()) &&
                Objects.equals(activityAssignmentFromDB.getFieldPlanId(), activityAssignment.getFieldPlanId());
        // Note: We allow assignedUser, status, conditionsMet, additionalDetails to be different
    }

    private ActivityFacility findActivityFacilityById(String activityFacilityId, List<ActivityFacility> activityFacilityListFromDB) {
        /*
         * Find and return the activity with the matching ID from the list of activity fetched from the database
         */
        return activityFacilityListFromDB.stream()
                .filter(p -> activityFacilityId.equals(String.valueOf(p.getId())))
                .findFirst()
                .orElse(null);
    }

    private ActivityAssignment findActivityAssignmentById(String activityAssignmentId, List<ActivityAssignment> activityAssignmentListFromDB) {
        /*
         * Find and return the activity with the matching ID from the list of activity fetched from the database
         */
        return activityAssignmentListFromDB.stream()
                .filter(p -> activityAssignmentId.equals(String.valueOf(p.getId())))
                .findFirst()
                .orElse(null);
    }

    private Object mergeListIntoAdditionalDetails(Object additionalDetails, String key, Object value) {
        if (additionalDetails instanceof Map) {
            ((Map<String, Object>) additionalDetails).put(key, value);
            return additionalDetails;
        } else {
            // default to HashMap if null or unknown type
            Map<String, Object> map = new HashMap<>();
            map.put(key, value);
            return map;
        }
    }

    /**
     * After installation approval, find the COMPLAINT_RESOLVER user within the organisation
     * for a linked user on the installation (see {@link ActivityFacility#getLinkedUsers()}) and add this
     * facility to their jurisdiction (first COMPLAINT_RESOLVER only).
     */
    private void addFacilityToComplaintResolverJurisdiction(ActivityFacility activityFacility, RequestInfo requestInfo) {
        try {
            if (activityFacility == null || activityFacility.getTenantId() == null) {
                log.warn("Cannot update complaint resolver jurisdiction: activityFacility or tenantId is null");
                return;
            }
            log.info("Complaint-resolver jurisdiction flow started for activityFacilityId={}, facilityId={}, tenantId={}",
                    activityFacility.getId(), activityFacility.getFacilityId(), activityFacility.getTenantId());
            log.info("Reference-user inputs for activityFacilityId={}: linkedUsers={}, assignedUser={}",
                    activityFacility.getId(),
                    activityFacility.getLinkedUsers(),
                    activityFacility.getAssignedUser());

            // Reference user: linkedUsers (search aggregate) -> activity_facility_users rows -> assignedUser
            String referenceUserId = resolveReferenceUserIdForComplaintResolver(activityFacility, requestInfo);

            if (referenceUserId == null) {
                log.info("No reference user (linkedUsers / activity_facility_users / assignedUser) found for activityFacility {}, skipping complaint resolver jurisdiction update", activityFacility.getId());
                return;
            }
            log.info("Reference user resolved for activityFacilityId={}: userId={}", activityFacility.getId(), referenceUserId);

            // Fetch organisation of the reference user from vendor-registry via org-user search
            String organisationId = fetchOrganisationIdForUser(referenceUserId, activityFacility, requestInfo);
            if (organisationId == null) {
                log.info("No organisation found for user {} and activityFacility {}, skipping complaint resolver jurisdiction update", referenceUserId, activityFacility.getId());
                return;
            }
            log.info("Resolved organisationId={} for referenceUserId={} and activityFacilityId={}",
                    organisationId, referenceUserId, activityFacility.getId());

            // From that organisation, find the first COMPLAINT_RESOLVER user
            Map<String, Object> complaintResolverOrgUser = fetchFirstComplaintResolverForOrganisation(organisationId, activityFacility, requestInfo);
            if (complaintResolverOrgUser == null) {
                log.info("No COMPLAINT_RESOLVER found in organisation {} for activityFacility {}, skipping jurisdiction update", organisationId, activityFacility.getId());
                return;
            }
            log.info("Found COMPLAINT_RESOLVER org-user for organisationId={} and activityFacilityId={}",
                    organisationId, activityFacility.getId());

            // Add facility to resolver's jurisdiction and call organisation user update
            updateComplaintResolverJurisdictionsWithFacility(complaintResolverOrgUser, activityFacility, requestInfo);
            log.info("Complaint-resolver jurisdiction flow finished for activityFacilityId={}", activityFacility.getId());

        } catch (Exception e) {
            log.error("Error while updating complaint resolver jurisdiction for activityFacility {}", activityFacility != null ? activityFacility.getId() : "null", e);
        }
    }

    /**
     * Resolve org reference from linked users (same as _search {@code linkedUsers}), then DB rows, then assigned user.
     */
    private String resolveReferenceUserIdForComplaintResolver(ActivityFacility activityFacility, RequestInfo requestInfo) {
        String fromLinkedUsersArray = pickReferenceUserIdFromLinkedUsersField(activityFacility, requestInfo);
        if (fromLinkedUsersArray != null) {
            log.info("Reference user resolved from activityFacility.linkedUsers: userId={}, totalLinkedUsers={}",
                    fromLinkedUsersArray,
                    activityFacility.getLinkedUsers() != null ? activityFacility.getLinkedUsers().size() : 0);
            return fromLinkedUsersArray;
        }
        List<ActivityFacilityUser> linked = fetchActivityFacilityUsers(activityFacility.getId(), activityFacility.getTenantId(), requestInfo);
        String fromRows = pickFirstActiveLinkedUserId(linked);
        if (fromRows != null) {
            log.info("Reference user resolved from activity_facility_users: userId={}, linkedUserCount={}",
                    fromRows, linked.size());
            return fromRows;
        }
        if (activityFacility.getAssignedUser() != null && !activityFacility.getAssignedUser().isBlank()) {
            log.info("Reference user resolved from assignedUser fallback: userId={}", activityFacility.getAssignedUser());
            return activityFacility.getAssignedUser();
        }
        return null;
    }

    /**
     * Uses {@link ActivityFacility#getLinkedUsers()} populated from SQL aggregate on facility search
     * (same as _search response). Prefers a user other than the current approver when possible.
     */
    private String pickReferenceUserIdFromLinkedUsersField(ActivityFacility activityFacility, RequestInfo requestInfo) {
        List<String> linkedUsers = activityFacility.getLinkedUsers();
        if (linkedUsers == null || linkedUsers.isEmpty()) {
            return null;
        }
        String currentApproverUuid = null;
        if (requestInfo != null && requestInfo.getUserInfo() != null) {
            currentApproverUuid = requestInfo.getUserInfo().getUuid();
        }
        for (String uid : linkedUsers) {
            if (uid == null || uid.isBlank()) {
                continue;
            }
            if (currentApproverUuid != null && currentApproverUuid.equalsIgnoreCase(uid)) {
                continue;
            }
            return uid;
        }
        for (String uid : linkedUsers) {
            if (uid != null && !uid.isBlank()) {
                return uid;
            }
        }
        return null;
    }

    private List<ActivityFacilityUser> fetchActivityFacilityUsers(String activityFacilityId, String tenantId, RequestInfo requestInfo) {
        try {
            ActivityFacilityUserSearchCriteria criteria = ActivityFacilityUserSearchCriteria.builder()
                    .activityFacilityId(new ArrayList<>(List.of(activityFacilityId)))
                    .tenantId(tenantId)
                    .build();
            ActivityFacilityUserSearchRequest searchRequest = ActivityFacilityUserSearchRequest.builder()
                    .criteria(criteria)
                    .requestInfo(requestInfo)
                    .build();
            SearchResponse<ActivityFacilityUser> response = facilityUsersService.search(
                    searchRequest,
                    activityConfiguration.getMaxLimit(),
                    0,
                    tenantId,
                    null,
                    false);
            if (response == null || response.getResponse() == null) {
                return Collections.emptyList();
            }
            return response.getResponse();
        } catch (Exception e) {
            log.error("Error while fetching activity facility users for activityFacility {}", activityFacilityId, e);
            return Collections.emptyList();
        }
    }

    private String pickFirstActiveLinkedUserId(List<ActivityFacilityUser> linked) {
        if (linked == null || linked.isEmpty()) {
            return null;
        }
        for (ActivityFacilityUser u : linked) {
            if (Boolean.TRUE.equals(u.getIsDeleted())) {
                continue;
            }
            if (u.getUserId() != null && !u.getUserId().isBlank()) {
                return u.getUserId();
            }
        }
        return null;
    }

    private String fetchOrganisationIdForUser(String userId, ActivityFacility activityFacility, RequestInfo requestInfo) {
        try {
            log.info("Searching organisation for reference userId={} and tenantId={}", userId, activityFacility.getTenantId());
            OrgUserSearchCriteria criteria = OrgUserSearchCriteria.builder()
                    .userId(List.of(userId))
                    .tenantId(activityFacility.getTenantId())
                    .build();

            OrgUserSearchRequest searchRequest = OrgUserSearchRequest.builder()
                    .requestInfo(requestInfo)
                    .criteria(criteria)
                    .build();

            List<?> orgUsers = searchOrgUsers(searchRequest, activityFacility.getTenantId(), 0, 10);
            if (orgUsers.isEmpty()) {
                log.info("Organisation search returned 0 records for userId={} and tenantId={}", userId, activityFacility.getTenantId());
                return null;
            }
            log.info("Organisation search returned {} records for userId={}", orgUsers.size(), userId);

            Object first = orgUsers.get(0);
            if (!(first instanceof Map)) {
                log.warn("First org-user search result is not a map for userId={}", userId);
                return null;
            }

            Map<String, Object> firstOrgUser = (Map<String, Object>) first;
            Object orgIdObj = firstOrgUser.get("organizationId");
            return orgIdObj != null ? orgIdObj.toString() : null;
        } catch (Exception e) {
            log.error("Error while fetching organisation for user {} and activityFacility {}", userId, activityFacility.getId(), e);
            return null;
        }
    }

    private Map<String, Object> fetchFirstComplaintResolverForOrganisation(String organisationId, ActivityFacility activityFacility, RequestInfo requestInfo) {
        try {
            log.info("Searching COMPLAINT_RESOLVER users for organisationId={} and tenantId={}",
                    organisationId, activityFacility.getTenantId());
            OrgUserSearchCriteria criteria = OrgUserSearchCriteria.builder()
                    .organizationId(List.of(organisationId))
                    .tenantId(activityFacility.getTenantId())
                    .build();

            OrgUserSearchRequest searchRequest = OrgUserSearchRequest.builder()
                    .requestInfo(requestInfo)
                    .criteria(criteria)
                    .build();

            int offset = 0;

            while (true) {
                List<?> orgUsers = searchOrgUsers(searchRequest, activityFacility.getTenantId(), offset, 100);
                if (orgUsers.isEmpty()) {
                    log.info("No org-users found for organisationId={} at offset={}", organisationId, offset);
                    return null;
                }
                log.info("Fetched {} org-users for organisationId={} at offset={}", orgUsers.size(), organisationId, offset);

                for (Object obj : orgUsers) {
                    if (obj instanceof Map && isComplaintResolverOrgUser((Map<String, Object>) obj)) {
                        log.info("Matched COMPLAINT_RESOLVER for organisationId={} at offset={}", organisationId, offset);
                        return (Map<String, Object>) obj;
                    }
                }

                if (orgUsers.size() < 100) {
                    // No more pages
                    return null;
                }

                offset += 100;
            }
        } catch (Exception e) {
            log.error("Error while fetching COMPLAINT_RESOLVER for organisation {} and activityFacility {}", organisationId, activityFacility.getId(), e);
            return null;
        }
    }

    private boolean isComplaintResolverOrgUser(Map<String, Object> orgUser) {
        Object userObj = orgUser.get("user");
        if (!(userObj instanceof Map)) {
            return false;
        }

        Map<String, Object> user = (Map<String, Object>) userObj;
        Object rolesObj = user.get("roles");
        if (!(rolesObj instanceof List)) {
            return false;
        }

        List<?> roles = (List<?>) rolesObj;
        return roles.stream().anyMatch(roleObj -> {
            if (!(roleObj instanceof Map)) {
                return false;
            }
            Object codeObj = ((Map<String, Object>) roleObj).get("code");
            return codeObj != null && "COMPLAINT_RESOLVER".equalsIgnoreCase(codeObj.toString());
        });
    }

    /**
     * Common helper to call org-user search and return the OrgUsers list (or empty list).
     */
    private List<?> searchOrgUsers(OrgUserSearchRequest searchRequest, String tenantId, int offset, int limit) {
        StringBuilder url = new StringBuilder(activityConfiguration.getOrgUserHost())
                .append(activityConfiguration.getOrgUserSearchUrl())
                .append("?tenantId=").append(tenantId)
                .append("&offset=").append(offset)
                .append("&limit=").append(limit);
        log.info("Calling org-user search API url={} tenantId={} offset={} limit={}", url, tenantId, offset, limit);

        Map<String, Object> response = serviceRequest.fetchResult(
                url,
                searchRequest,
                new TypeReference<Map<String, Object>>() {
                });

        if (response == null) {
            return Collections.emptyList();
        }

        Object orgUsersObj = response.get("OrgUsers");
        if (!(orgUsersObj instanceof List)) {
            return Collections.emptyList();
        }

        return (List<?>) orgUsersObj;
    }

    /**
     * Resolves vendor organisation names for users assigned as INSTALLATION_REPORT_PART_B_EDITOR
     * on the same installation plan (via activity assignment search criteria).
     */
    private Map<String, String> fetchVendorNamesByUserIds(List<String> userIds, String tenantId, RequestInfo requestInfo) {
        if (userIds == null || userIds.isEmpty()) {
            return Collections.emptyMap();
        }

        try {
            OrgUserSearchCriteria criteria = OrgUserSearchCriteria.builder()
                    .userId(userIds)
                    .tenantId(tenantId)
                    .build();
            OrgUserSearchRequest searchRequest = OrgUserSearchRequest.builder()
                    .requestInfo(requestInfo)
                    .criteria(criteria)
                    .build();

            List<?> orgUsers = searchOrgUsers(searchRequest, tenantId, 0, Math.max(userIds.size(), 10));
            if (orgUsers.isEmpty()) {
                return Collections.emptyMap();
            }

            Map<String, String> organisationIdByUserId = new HashMap<>();
            for (Object obj : orgUsers) {
                if (!(obj instanceof Map)) {
                    continue;
                }
                Map<String, Object> orgUser = (Map<String, Object>) obj;
                Object userIdObj = orgUser.get("userId");
                Object organisationIdObj = orgUser.get("organizationId");
                if (userIdObj == null || organisationIdObj == null) {
                    continue;
                }
                organisationIdByUserId.putIfAbsent(userIdObj.toString(), organisationIdObj.toString());
            }

            if (organisationIdByUserId.isEmpty()) {
                return Collections.emptyMap();
            }

            Map<String, String> organisationNameById = fetchOrganisationNamesByIds(
                    organisationIdByUserId.values().stream().distinct().toList(),
                    tenantId,
                    requestInfo
            );

            Map<String, String> vendorNameByUserId = new HashMap<>();
            organisationIdByUserId.forEach((userId, organisationId) -> {
                String organisationName = organisationNameById.get(organisationId);
                if (organisationName != null) {
                    vendorNameByUserId.put(userId, organisationName);
                }
            });
            return vendorNameByUserId;
        } catch (Exception e) {
            log.error("Error while fetching vendor names for userIds {}", userIds, e);
            return Collections.emptyMap();
        }
    }

    private Map<String, String> fetchOrganisationNamesByIds(List<String> organisationIds, String tenantId, RequestInfo requestInfo) {
        if (organisationIds == null || organisationIds.isEmpty()) {
            return Collections.emptyMap();
        }

        try {
            Map<String, Object> searchCriteria = new HashMap<>();
            searchCriteria.put("ids", organisationIds);
            searchCriteria.put("tenantId", tenantId);

            Map<String, Object> searchRequest = new HashMap<>();
            searchRequest.put("RequestInfo", requestInfo);
            searchRequest.put("SearchCriteria", searchCriteria);

            StringBuilder url = new StringBuilder(activityConfiguration.getOrgUserHost())
                    .append(activityConfiguration.getOrganisationSearchUrl())
                    .append("?tenantId=").append(tenantId)
                    .append("&limit=").append(organisationIds.size());

            Map<String, Object> response = serviceRequest.fetchResult(
                    url,
                    searchRequest,
                    new TypeReference<Map<String, Object>>() {
                    });

            if (response == null) {
                return Collections.emptyMap();
            }

            Object organisationsObj = response.get("organisations");
            if (!(organisationsObj instanceof List)) {
                return Collections.emptyMap();
            }

            Map<String, String> organisationNameById = new HashMap<>();
            for (Object obj : (List<?>) organisationsObj) {
                if (!(obj instanceof Map)) {
                    continue;
                }
                Map<String, Object> organisation = (Map<String, Object>) obj;
                Object idObj = organisation.get("id");
                Object nameObj = organisation.get("name");
                if (idObj != null && nameObj != null) {
                    organisationNameById.put(idObj.toString(), nameObj.toString());
                }
            }
            return organisationNameById;
        } catch (Exception e) {
            log.error("Error while fetching organisation names for organisationIds {}", organisationIds, e);
            return Collections.emptyMap();
        }
    }

    private void updateComplaintResolverJurisdictionsWithFacility(Map<String, Object> orgUser,
                                                                  ActivityFacility activityFacility,
                                                                  RequestInfo requestInfo) {
        if (orgUser == null) {
            return;
        }

        try {
            Object userObj = orgUser.get("user");
            if (!(userObj instanceof Map)) {
                log.warn("OrgUser user field is not a map, skipping jurisdiction update");
                return;
            }

            Map<String, Object> user = (Map<String, Object>) userObj;
            Object userUuidObj = user.get("uuid");
            Object userIdObj = user.get("id");
            log.info("Preparing jurisdiction update for resolver userUuid={} userId={} activityFacilityId={}",
                    userUuidObj, userIdObj, activityFacility.getId());

            // Jurisdiction list is under key "jurisdiction" as per vendor-registry User model
            Object jurisdictionsObj = user.get("jurisdiction");
            List<Map<String, Object>> jurisdictions;
            if (jurisdictionsObj instanceof List) {
                jurisdictions = (List<Map<String, Object>>) jurisdictionsObj;
            } else {
                jurisdictions = new ArrayList<>();
            }

            // Use facility boundary code as jurisdiction boundary
            String boundaryCode = activityFacility.getFacility() != null
                    ? activityFacility.getFacility().getBoundaryCode()
                    : null;

            if (boundaryCode == null) {
                log.warn("Boundary code is null for activityFacility {}, skipping jurisdiction update", activityFacility.getId());
                return;
            }
            log.info("Jurisdiction boundary candidate for resolver update: boundaryCode={} tenantId={}",
                    boundaryCode, activityFacility.getTenantId());

            boolean alreadyPresent = jurisdictions.stream().anyMatch(j -> {
                Object boundary = j.get("boundary");
                return boundary != null && boundaryCode.equals(boundary.toString());
            });

            if (alreadyPresent) {
                log.info("Boundary {} already present in complaint resolver jurisdiction, skipping update", boundaryCode);
                return;
            }

            Map<String, Object> newJurisdiction = new HashMap<>();
            newJurisdiction.put("hierarchy", "ADMIN");
            newJurisdiction.put("boundary", boundaryCode);
            newJurisdiction.put("boundaryType", "Facility");
            newJurisdiction.put("tenantId", activityFacility.getTenantId());
            newJurisdiction.put("isActive", Boolean.TRUE);

            jurisdictions.add(newJurisdiction);
            user.put("jurisdiction", jurisdictions);

            // Build update request payload for organisation user update API
            Map<String, Object> updateBody = new HashMap<>();
            Object orgUserOrgId = orgUser.get("organizationId");
            Object orgUserUser = orgUser.get("user");
            if (orgUserOrgId == null || orgUserUser == null) {
                log.warn("Skipping complaint resolver jurisdiction update due to missing OrgUser fields: organizationId={}, userPresent={}", orgUserOrgId, orgUserUser != null);
                return;
            }

            updateBody.putAll(orgUser);
            updateBody.put("RequestInfo", requestInfo);

            StringBuilder url = new StringBuilder(activityConfiguration.getOrgUserHost())
                    .append(activityConfiguration.getOrgUserUpdateUrl());
            log.info("Calling org-user update API url={} for resolver userUuid={} with new boundary={}",
                    url, userUuidObj, boundaryCode);

            serviceRequest.fetchResult(url, updateBody);
            log.info("Successfully updated complaint resolver jurisdiction for boundary {}", boundaryCode);
        } catch (Exception e) {
            log.error("Error while updating complaint resolver jurisdiction for facility {}", activityFacility.getFacilityId(), e);
        }
    }

    /**
     * Trigger installation completion side effects:
     * 1. Create Asset AMCs for installed assets from the project's AMC configuration
     * 2. Generate all future visits for each configuration in DRAFT state
     */
    private void triggerInstallationCompletionSideEffects(ActivityFacility activityFacility, RequestInfo requestInfo, String activityFacilityId) {
        try {
            log.info("Triggering installation completion side effects for activity facility: {}", activityFacilityId);

            // Get project ID from installation plan
            String projectId = null;
            if (activityFacility.getFieldPlanId() != null) {
                log.debug("Fetching installation plan for fieldPlanId: {}", activityFacility.getFieldPlanId());
                FieldPlan fieldPlan = activityValidator.getFieldPlanById(
                        requestInfo,
                        activityFacility.getFieldPlanId(),
                        activityFacility.getTenantId());
                if (fieldPlan != null) {
                    projectId = fieldPlan.getProjectId();
                    log.debug("Retrieved projectId: {} from installation plan", projectId);
                }
            }

            if (projectId == null || projectId.isEmpty()) {
                log.warn("Project ID not found for activity facility: {}. Skipping AMC side effects.", activityFacilityId);
                return;
            }

            // Fetch installed assets for this facility
            log.debug("Fetching installed assets for activity facility: {}", activityFacilityId);
            AssetSearchCriteria assetSearchCriteria = AssetSearchCriteria.builder()
                    .activityFacilityID(activityFacilityId)
                    .tenantId(activityFacility.getTenantId())
                    .build();

            AssetSearchRequest assetSearchRequest = AssetSearchRequest.builder()
                    .requestInfo(requestInfo)
                    .criteria(assetSearchCriteria)
                    .build();

            StringBuilder assetSearchUri = new StringBuilder(activityConfiguration.getAssetHost())
                    .append(activityConfiguration.getAssetSearchUrl());

            List<Asset> installedAssets = serviceRequest.fetchResult(
                    assetSearchUri,
                    assetSearchRequest,
                    new TypeReference<>() {
                    });

            int assetCount = installedAssets != null ? installedAssets.size() : 0;
            if (installedAssets == null || installedAssets.isEmpty()) {
                log.info("No installed assets found for activity facility: {}. Skipping AMC side effects.", activityFacilityId);
                return;
            }
            log.debug("Found {} installed assets for activity facility: {}", assetCount, activityFacilityId);

            // Get installation date
            Long installationDate = activityFacility.getAuditDetails().getLastModifiedTime();
            if (installationDate == null) {
                installationDate = System.currentTimeMillis();
                log.debug("Using current timestamp as installation date");
            }

            // Call AMC scheduler service to process installation completion
            log.debug("Calling AMC scheduler service for installation completion, projectId: {}, facilityId: {}", projectId, activityFacility.getFacilityId());
            amcSchedulerService.processInstallationCompletion(
                    projectId,
                    activityFacility.getFacilityId(),
                    activityFacility.getTenantId(),
                    installedAssets,
                    installationDate,
                    requestInfo
            );

            log.info("Successfully triggered installation completion side effects for activity facility: {}, assets processed: {}", activityFacilityId, assetCount);

        } catch (Exception e) {
            log.error("Error triggering installation completion side effects for activity facility: {}", activityFacilityId, e);
        }
    }

}
