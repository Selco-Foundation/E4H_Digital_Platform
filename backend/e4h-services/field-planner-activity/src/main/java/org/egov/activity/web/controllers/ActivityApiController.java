package org.egov.activity.web.controllers;


import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.annotations.ApiParam;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.extern.slf4j.Slf4j;
import org.egov.activity.config.ActivityConfiguration;
import org.egov.activity.service.ActivityFacilityOtpService;
import org.egov.activity.service.ActivityFacilityUsersService;
import org.egov.activity.service.ActivityService;
import org.egov.activity.service.ActivityFilterOptionsService;
import org.egov.activity.service.ActivitySummaryService;
import org.egov.activity.service.FacilityWorkflowService;
import org.egov.activity.service.InstallationReportRegenerationService;
import org.egov.activity.web.models.*;
import org.egov.activity.web.models.otp.ActivityFacilityOtpRequest;
import org.egov.activity.web.models.filter.FilterOptionsResponse;
import org.egov.activity.web.models.summary.ActivitySummaryResponse;
import org.egov.activity.web.models.otp.OtpGenerateResponse;
import org.egov.activity.web.models.otp.OtpValidateResponse;
import org.egov.common.contract.models.RequestInfoWrapper;
import org.egov.common.contract.response.ResponseInfo;
import org.egov.common.models.core.URLParams;
import org.egov.common.producer.Producer;
import org.egov.common.utils.ResponseInfoFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;


@Controller
@RequestMapping("/v1/activities")
@Validated
@Slf4j
public class ActivityApiController {

    private final HttpServletRequest httpServletRequest;
    private final ActivityService activityService;
    private final ActivityFacilityUsersService facilityUsersService;
    private final FacilityWorkflowService facilityWorkflowService;
    private final InstallationReportRegenerationService installationReportRegenerationService;
    private final KafkaTemplate<String, Object> kafkaTemplate;
    private final ActivityFacilityOtpService otpService;
    private final ActivitySummaryService summaryService;
    private final ActivityFilterOptionsService filterOptionsService;

    @Autowired
    public ActivityApiController(HttpServletRequest httpServletRequest,
                                 ActivityService activityService, ActivityFacilityUsersService facilityUsersService, FacilityWorkflowService facilityWorkflowService, KafkaTemplate<String, Object> kafkaTemplate,InstallationReportRegenerationService installationReportRegenerationService,
                                 ActivityFacilityOtpService otpService, ActivitySummaryService summaryService,
                                 ActivityFilterOptionsService filterOptionsService) {
        this.httpServletRequest = httpServletRequest;
        this.activityService = activityService;
        this.facilityUsersService = facilityUsersService;
        this.facilityWorkflowService = facilityWorkflowService;
        this.installationReportRegenerationService = installationReportRegenerationService;
        this.kafkaTemplate = kafkaTemplate;
        this.otpService = otpService;
        this.summaryService = summaryService;
        this.filterOptionsService = filterOptionsService;
    }

    /**
     * Sends an OTP by SMS to the facility POC (facility_details.pocContact) of the activity facility.
     * Returns 429 with sent=false, an errorCode and the wait in resendAfterSeconds when rate-limited.
     */
    @PostMapping("/_generate-otp")
    public ResponseEntity<OtpGenerateResponse> generateOtp(@Valid @RequestBody ActivityFacilityOtpRequest request) {
        log.info("Received request to generate OTP for activityFacilityId: {}", request.getActivityFacilityId());
        return otpResponse(request, otpService.sendOtp(request));
    }

    /** Same as _generate-otp, under the same rate limit. */
    @PostMapping("/_resend-otp")
    public ResponseEntity<OtpGenerateResponse> resendOtp(@Valid @RequestBody ActivityFacilityOtpRequest request) {
        log.info("Received request to resend OTP for activityFacilityId: {}", request.getActivityFacilityId());
        return otpResponse(request, otpService.sendOtp(request));
    }

    /**
     * Checks the OTP of the activity facility. valid=false comes with errorCode OTP_INVALID,
     * OTP_EXPIRED or OTP_TOO_MANY_ATTEMPTS, and remainingAttempts.
     */
    @PostMapping("/_validate-otp")
    public ResponseEntity<OtpValidateResponse> validateOtp(@Valid @RequestBody ActivityFacilityOtpRequest request) {
        log.info("Received request to validate OTP for activityFacilityId: {}", request.getActivityFacilityId());
        OtpValidateResponse response = otpService.validateOtp(request);
        response.setResponseInfo(ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true));
        return ResponseEntity.ok(response);
    }

    private ResponseEntity<OtpGenerateResponse> otpResponse(ActivityFacilityOtpRequest request, OtpGenerateResponse response) {
        response.setResponseInfo(ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), response.isSent()));
        return ResponseEntity.status(response.isSent() ? HttpStatus.OK : HttpStatus.TOO_MANY_REQUESTS).body(response);
    }

    @RequestMapping(value = "/_create", method = RequestMethod.POST)
    public ResponseEntity<ActivityResponse> createActivity(@ApiParam(value = "Create activity data.", required = true) @Valid @RequestBody ActivityBulkRequest request) {
        log.trace("createActivity endpoint invoked");
        int activityCount = request.getActivities() != null ? request.getActivities().size() : 0;
        log.info("Received request to create {} activities", activityCount);
        List<Activity> activities = activityService.createActivity(request);
        ActivityResponse response = ActivityResponse.builder()
                .activities(activities)
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(request.getRequestInfo(), true))
                .build();
        log.debug("Returning response with {} activities", activities != null ? activities.size() : 0);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @RequestMapping(value = "/_update", method = RequestMethod.POST)
    public ResponseEntity<ActivityFacilityResponse> updateActivityFacility(@ApiParam(value = "Details for the updated Project.", required = true) @Valid @RequestBody ActivityFacilityBulkRequest request) {
        log.trace("updateActivityFacility endpoint invoked");
        int facilityCount = request.getActivityFacilities() != null ? request.getActivityFacilities().size() : 0;
        log.info("Received request to update {} activity facilities", facilityCount);
        ActivityFacilityBulkRequest enrichedFieldPlanRequest = activityService.updateActivityFacility(request);

        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true);
        ActivityFacilityResponse activityFacilityResponse = ActivityFacilityResponse.builder().responseInfo(responseInfo).activityFacilities(enrichedFieldPlanRequest.getActivityFacilities()).build();
        log.debug("Returning response with {} updated activity facilities", enrichedFieldPlanRequest.getActivityFacilities() != null ? enrichedFieldPlanRequest.getActivityFacilities().size() : 0);
        return new ResponseEntity<ActivityFacilityResponse>(activityFacilityResponse, HttpStatus.OK);
    }

    @RequestMapping(value = "/_delete", method = RequestMethod.POST)
    public ResponseEntity<ActivityFacilityResponse> deleteActivityFacility(@ApiParam(value = "Delete activity Facility.", required = true) @Valid @RequestBody ActivityFacilityBulkRequest request) {
        log.trace("deleteActivityFacility endpoint invoked");
        int facilityCount = request.getActivityFacilities() != null ? request.getActivityFacilities().size() : 0;
        log.info("Received request to delete {} activity facilities", facilityCount);
        List<ActivityFacility> activityFacilities = activityService.delete(request);
        ActivityFacilityResponse response = ActivityFacilityResponse.builder()
                .activityFacilities(activityFacilities)
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(request.getRequestInfo(), true))
                .build();
        log.debug("Returning response with {} deleted activity facilities", activityFacilities != null ? activityFacilities.size() : 0);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    /**
     * Counts for the mobile Home screen's Installation tab in one call: totals per status group,
     * the raw per-status counts, the distinct project count, and the supervisor groups for an
     * INSTALLATION_REPORT_PART_B_EDITOR. Scoped to the caller exactly like /_search; a statuses
     * filter in the body is ignored. Body: {"RequestInfo": ..., "ActivityFacility": {"tenantId": "in"}}.
     */
    @PostMapping("/_summary")
    public ResponseEntity<ActivitySummaryResponse> summary(@RequestBody ActivityFacilitySearchRequest request,
                                                           @RequestParam(value = "tenantId", required = false) String tenantId) {
        log.info("Received request for the activity facility summary");
        ActivitySummaryResponse response = summaryService.summarize(request, tenantId);
        response.setResponseInfo(ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true));
        return ResponseEntity.ok(response);
    }

    /**
     * Values of the mobile Filter sheet - projects, system types, districts and blocks - found in
     * the caller's assigned installations, scoped exactly like /_search. District and block names
     * are localized in ?locale= (default en_IN). Body: {"RequestInfo": ..., "ActivityFacility": {"tenantId": "in"}}.
     */
    @PostMapping("/_filter-options")
    public ResponseEntity<FilterOptionsResponse> filterOptions(@RequestBody ActivityFacilitySearchRequest request,
                                                               @RequestParam(value = "tenantId", required = false) String tenantId,
                                                               @RequestParam(value = "locale", required = false) String locale) {
        log.info("Received request for the activity facility filter options");
        FilterOptionsResponse response = filterOptionsService.getFilterOptions(request, tenantId, locale);
        response.setResponseInfo(ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true));
        return ResponseEntity.ok(response);
    }

    @RequestMapping(value = "/_search", method = RequestMethod.POST)
    public ResponseEntity<FacilityStatusResponse> searchActivityFacility(
            @ApiParam(value = "Details for the Activity Facility.", required = true) @Valid @RequestBody ActivityFacilitySearchRequest request,
            @Valid @ModelAttribute URLParams urlParams
    ) {
        log.trace("searchActivityFacility endpoint invoked with limit: {}, offset: {}, tenantId: {}", urlParams.getLimit(), urlParams.getOffset(), urlParams.getTenantId());
        log.info("Received request to search activity facilities");
        // Once, so the page and totalCount below share the same resolved plans.
        activityService.applyProjectFilter(request, urlParams.getTenantId());
        List<ActivityFacility> activityFacilityList = activityService.searchActivityFacility(
                request,
                urlParams.getLimit(),
                urlParams.getOffset(),
                urlParams.getTenantId(),
                urlParams.getIncludeDeleted(),
                urlParams.getLastChangedSince()
        );
        log.debug("Retrieved {} activity facilities from search", activityFacilityList != null ? activityFacilityList.size() : 0);
        Integer count = activityService.countAllFacilityActivities(request, urlParams.getTenantId(), urlParams.getLastChangedSince(), urlParams.getIncludeDeleted());
        log.debug("Total count of activity facilities: {}", count);
        // Fetch all transactions by activityFacilityIds
        List<String> activityFacilityIds = activityFacilityList.stream().map(ActivityFacility::getId).toList();
        List<Transaction> allTransactions = activityService.getTransactionsForActivityFacility(activityFacilityIds);

        // Fetch all comments by transactionIds
        List<String> txnIds = allTransactions.stream().map(Transaction::getTransactionId).toList();
        List<Comment> allComments = activityService.getCommentsForTransaction(txnIds);

        // Group transactions by activityFacilityId
        Map<String, List<Transaction>> txnsByActivityFacilityId = allTransactions.stream()
                .collect(Collectors.groupingBy(Transaction::getActivityFacilityId));

        // Group comments by transactionId
        Map<String, List<Comment>> commentsByTxnId = allComments.stream()
                .collect(Collectors.groupingBy(Comment::getTransactionId));

        List<FacilityStatusWrapper> projectStatusWrappers = new ArrayList<>();
        for (ActivityFacility activityFacility : activityFacilityList) {
            String status = null;
            if (activityFacility != null && activityFacility.getStatus()!=null) {
                status = activityFacility.getStatus();
            }

            // Surface the systemType stored in the activityFacility's additionalDetails (set at
            // installation plan scheduling time, see FieldPlannerService#buildActivityFacilityAdditionalDetails)
            // onto facility_details, so consumers reading the facility object see it there too.
            if (activityFacility != null && activityFacility.getFacility() != null
                    && activityFacility.getAdditionalDetails() != null) {
                Object systemType = activityFacility.getAdditionalDetails().get("systemType");
                if (systemType != null) {
                    Map<String, Object> facilityDetails = activityFacility.getFacility().getFacilityDetails();
                    if (facilityDetails == null) {
                        facilityDetails = new HashMap<>();
                        activityFacility.getFacility().setFacilityDetails(facilityDetails);
                    }
                    facilityDetails.put("systemType", systemType);
                }
            }

            List<Transaction> txns = txnsByActivityFacilityId.getOrDefault(activityFacility.getId(), Collections.emptyList());
            for (Transaction txn : txns) {
                txn.setComments(commentsByTxnId.getOrDefault(txn.getTransactionId(), Collections.emptyList()));
            }

            List<ProcessInstance> processInstances = facilityWorkflowService.getProcessInstanceById(
                    activityFacility.getId(),
                    activityFacility.getTenantId(),
                    request.getRequestInfo()
            );
            FacilityStatusWrapper wrapper = FacilityStatusWrapper.builder()
                    .activityFacility(activityFacility)
                    .status(status)
                    .transactions(txns)
                    .processInstances(processInstances)
                    .build();
            projectStatusWrappers.add(wrapper);
        }

        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true);
        FacilityStatusResponse projectResponse = FacilityStatusResponse.builder()
                .responseInfo(responseInfo)
                .facility(projectStatusWrappers)
                .totalCount(count)
                .build();

        return ResponseEntity.ok(projectResponse);
    }

    /**
     * Installation reports (INSTALLATION_REPORT_BOM) of every activity facility of one installation
     * plan approved by QC SPOC.
     */
    @PostMapping("/installation-report/fieldplan/_search")
    public ResponseEntity<InstallationReportDocumentResponse> searchInstallationReportsByFieldPlan(
            @ApiParam(value = "Request info.", required = true) @Valid @RequestBody RequestInfoWrapper requestInfoWrapper,
            @RequestParam("fieldPlanId") String fieldPlanId,
            @RequestParam(value = "tenantId", required = false) String tenantId) {
        log.info("Received request to search installation reports for fieldPlanId: {}", fieldPlanId);
        List<InstallationReportDocument> documents = activityService.searchInstallationReportDocumentsByFieldPlanId(
                requestInfoWrapper.getRequestInfo(), fieldPlanId, tenantId);
        return ResponseEntity.ok(buildInstallationReportResponse(requestInfoWrapper, documents));
    }

    /**
     * Same, for every installation plan of a project.
     */
    @PostMapping("/installation-report/project/_search")
    public ResponseEntity<InstallationReportDocumentResponse> searchInstallationReportsByProject(
            @ApiParam(value = "Request info.", required = true) @Valid @RequestBody RequestInfoWrapper requestInfoWrapper,
            @RequestParam("projectId") String projectId,
            @RequestParam(value = "tenantId", required = false) String tenantId) {
        log.info("Received request to search installation reports for projectId: {}", projectId);
        List<InstallationReportDocument> documents = activityService.searchInstallationReportDocumentsByProjectId(
                requestInfoWrapper.getRequestInfo(), projectId, tenantId);
        return ResponseEntity.ok(buildInstallationReportResponse(requestInfoWrapper, documents));
    }

    /**
     * Number of approved installation reports matching the download filters (approval date,
     * projects, districts), scoped to the caller's assignments. Backs the "Download N reports" label.
     */
    @PostMapping("/installation-report/_count")
    public ResponseEntity<InstallationReportCountResponse> countInstallationReports(
            @ApiParam(value = "Installation report filters.", required = true) @Valid @RequestBody InstallationReportFilterRequest request,
            @RequestParam(value = "tenantId", required = false) String tenantId) {
        log.info("Received request to count installation reports");
        int count = activityService.countApprovedInstallationReports(request, tenantId);
        return ResponseEntity.ok(InstallationReportCountResponse.builder()
                .responseInfo(ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true))
                .count(count)
                .build());
    }

    /**
     * Same filters as _count: one { activityFacilityId, facilityName, filestoreId } per report, for
     * the app to download from filestore.
     */
    @PostMapping("/installation-report/_download")
    public ResponseEntity<InstallationReportDownloadResponse> downloadInstallationReports(
            @ApiParam(value = "Installation report filters.", required = true) @Valid @RequestBody InstallationReportFilterRequest request,
            @RequestParam(value = "tenantId", required = false) String tenantId) {
        log.info("Received request to download installation reports");
        InstallationReportDownloadResponse response = activityService.downloadApprovedInstallationReports(request, tenantId);
        response.setResponseInfo(ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true));
        return ResponseEntity.ok(response);
    }

    /**
     * One-off backfill: regenerates the INSTALLATION_REPORT_BOM PDFs named by their documentUid
     * with the current pdf-service templates, and returns the UPDATE statements swapping the new
     * fileStoreIds into eg_wf_document_v2 - that table has no update path through the service.
     * <p>
     * Disabled unless activity.installation-report.regenerate.enabled is true. Defaults to a dry
     * run: the PDFs are generated and can be reviewed, but no SQL is handed out until the caller
     * sends dryRun=false.
     */
    @PostMapping("/installation-report/_regenerate")
    public ResponseEntity<InstallationReportRegenerateResponse> regenerateInstallationReports(
            @ApiParam(value = "Documents to regenerate.", required = true) @Valid @RequestBody InstallationReportRegenerateRequest request) {
        int documentCount = request.getDocumentUids() != null ? request.getDocumentUids().size() : 0;
        log.info("Received installation report regeneration request for {} document(s)", documentCount);
        InstallationReportRegenerateResponse response = installationReportRegenerationService.regenerate(request);
        response.setResponseInfo(ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true));
        return ResponseEntity.ok(response);
    }

    private InstallationReportDocumentResponse buildInstallationReportResponse(RequestInfoWrapper requestInfoWrapper,
                                                                              List<InstallationReportDocument> documents) {
        log.debug("Returning {} installation report documents", documents.size());
        return InstallationReportDocumentResponse.builder()
                .responseInfo(ResponseInfoFactory.createResponseInfo(requestInfoWrapper.getRequestInfo(), true))
                .installationReportDocuments(documents)
                .totalCount(documents.size())
                .build();
    }

    @RequestMapping(value = "/_assign-activity", method = RequestMethod.POST)
    public ResponseEntity<ActivityAssignmentResponse> activityAssignmentV1CreatePost(@ApiParam(value = "Capture linkage of Project and facility.", required = true) @Valid @RequestBody ActivityAssignmentBulkRequest request) {
        log.trace("activityAssignmentV1CreatePost endpoint invoked");
        int assignmentCount = request.getActivityAssignments() != null ? request.getActivityAssignments().size() : 0;
        log.info("Received request to create {} activity assignments", assignmentCount);
        List<ActivityAssignment> activityAssignments = activityService.createActivityAssignment(request);
        ActivityAssignmentResponse response = ActivityAssignmentResponse.builder()
                .activityAssignment(activityAssignments)
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(request.getRequestInfo(), true))
                .build();
        log.debug("Returning response with {} activity assignments", activityAssignments != null ? activityAssignments.size() : 0);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @RequestMapping(value = "/assignment/_update", method = RequestMethod.POST)
    public ResponseEntity<ActivityAssignmentResponse> updateFieldPlan(@ApiParam(value = "Details for the updated Project.", required = true) @Valid @RequestBody ActivityAssignmentBulkRequest request) {
        log.trace("updateFieldPlan endpoint invoked");
        int assignmentCount = request.getActivityAssignments() != null ? request.getActivityAssignments().size() : 0;
        log.info("Received request to update {} activity assignments", assignmentCount);
        ActivityAssignmentBulkRequest enrichedFieldPlanRequest = activityService.updateActivityAssignment(request);

        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true);
        ActivityAssignmentResponse activityAssignmentResponse = ActivityAssignmentResponse.builder().responseInfo(responseInfo).activityAssignment(enrichedFieldPlanRequest.getActivityAssignments()).build();
        log.debug("Returning response with {} updated activity assignments", enrichedFieldPlanRequest.getActivityAssignments() != null ? enrichedFieldPlanRequest.getActivityAssignments().size() : 0);
        return new ResponseEntity<ActivityAssignmentResponse>(activityAssignmentResponse, HttpStatus.OK);
    }

    @RequestMapping(value = "/assignment/_search", method = RequestMethod.POST)
    public ResponseEntity<ActivityAssignmentResponse> searchActivityAssignment(
            @ApiParam(value = "Details for the fieldPlan.", required = true) @Valid @RequestBody ActivityAssignmentSearchRequest request,
            @Valid @ModelAttribute URLParams urlParams
    ) {
        log.trace("searchActivityAssignment endpoint invoked with limit: {}, offset: {}, tenantId: {}", urlParams.getLimit(), urlParams.getOffset(), urlParams.getTenantId());
        log.info("Received request to search activity assignments");
        List<ActivityAssignment> activityAssignments = activityService.searchAssignedActivity(
                request,
                urlParams.getLimit(),
                urlParams.getOffset(),
                urlParams.getTenantId(),
                urlParams.getIncludeDeleted(),
                urlParams.getLastChangedSince()
        );
        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true);
        Integer count = activityService.countAllAssignedActivities(request, urlParams.getTenantId(), urlParams.getLastChangedSince(), urlParams.getIncludeDeleted());
        log.debug("Retrieved {} activity assignments from search, total count: {}", activityAssignments != null ? activityAssignments.size() : 0, count);
        ActivityAssignmentResponse activityAssignmentResponse = ActivityAssignmentResponse.builder().responseInfo(responseInfo).activityAssignment(activityAssignments).totalCount(count).build();
        return new ResponseEntity<ActivityAssignmentResponse>(activityAssignmentResponse, HttpStatus.OK);
    }

    @RequestMapping(value = "/_unassign-activity", method = RequestMethod.POST)
    public ResponseEntity<ActivityAssignmentResponse> activityAssignmentUnassign(@ApiParam(value = "Capture linkage of Installation Plan and facility.", required = true) @Valid @RequestBody ActivityAssignmentBulkRequest request) {
        log.trace("activityAssignmentUnassign endpoint invoked");
        int assignmentCount = request.getActivityAssignments() != null ? request.getActivityAssignments().size() : 0;
        log.info("Received request to unassign {} activity assignments", assignmentCount);
        List<ActivityAssignment> activityAssignments = activityService.unassignActivityAssignment(request);
        ActivityAssignmentResponse response = ActivityAssignmentResponse.builder()
                .activityAssignment(activityAssignments)
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(request.getRequestInfo(), true))
                .build();
        log.debug("Returning response with {} unassigned activity assignments", activityAssignments != null ? activityAssignments.size() : 0);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @RequestMapping(value = "/_assign-staff", method = RequestMethod.POST)
    public ResponseEntity<ActivityFacilityResponse> activityFacilityV1CreatePost(@ApiParam(value = "Capture linkage of Project and facility.", required = true) @Valid @RequestBody ActivityFacilityBulkRequest request) {
        log.trace("activityFacilityV1CreatePost endpoint invoked");
        int facilityCount = request.getActivityFacilities() != null ? request.getActivityFacilities().size() : 0;
        log.info("Received request to create {} activity facilities", facilityCount);
        List<ActivityFacility> activityFacilities = activityService.createActivityFacility(request);
        ActivityFacilityResponse response = ActivityFacilityResponse.builder()
                .activityFacilities(activityFacilities)
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(request.getRequestInfo(), true))
                .build();
        log.debug("Returning response with {} activity facilities", activityFacilities != null ? activityFacilities.size() : 0);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @PostMapping("/workflow/update")
    public ResponseEntity<FacilityStatusResponse> updateProjectWorkflow(
            @Valid @RequestBody FacilityWorkflowRequest request) throws Exception {
        log.trace("updateProjectWorkflow endpoint invoked for activityFacilityId: {}", request.getActivityFacilityId());
        log.info("Received request to update workflow for activity facility: {}, action: {}", request.getActivityFacilityId(), request.getWorkflow().getAction());
        FacilityStatusWrapper updatedActivityFacility = activityService.updateFacilityWorkflow(request);

        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(request.getRequestInfo(), true);
        log.debug("Returning workflow update response for activityFacilityId: {}", request.getActivityFacilityId());
        return ResponseEntity.ok(FacilityStatusResponse.builder()
                .responseInfo(responseInfo)
                .facility(List.of(updatedActivityFacility))
                .build());
    }

    @PostMapping("/bulk/workflow/update")
    public ResponseEntity<BulkFacilityUpdateResponse> updateBulkProjectWorkflow(
            @ApiParam(value = "Bulk project workflow activity Facility request", required = true)
            @Valid @RequestBody FacilityBulkApproveRequest projectBulkApproveRequest) throws Exception {

        Map<String, Object> result = activityService.updateBulkActivityFacilityWorkflow(projectBulkApproveRequest);
        List<String> failedActivityFacilityIDs = result.get("failedActivityFacilityIDs") instanceof List<?> list ?
                list.stream().map(String::valueOf).collect(Collectors.toList()) : Collections.emptyList();
        List<String> succeededActivityFacilityIDs = result.get("succeededActivityFacilityIDs") instanceof List<?> list ?
                list.stream().map(String::valueOf).collect(Collectors.toList()) : Collections.emptyList();
        int totalActivityFacilities = result.get("totalActivityFacilities") instanceof Integer count ? count : 0;

        ResponseInfo responseInfo = ResponseInfoFactory.createResponseInfo(projectBulkApproveRequest.getRequestInfo(), true);

        BulkFacilityUpdateResponse response = BulkFacilityUpdateResponse.builder()
                .responseInfo(responseInfo)
                .failedProjectIDs(failedActivityFacilityIDs)
                .succeededProjectIDs(succeededActivityFacilityIDs)
                .build();
        if (failedActivityFacilityIDs.isEmpty()) {
            // All succeeded
            return ResponseEntity.status(HttpStatus.OK).body(response);
        } else if (failedActivityFacilityIDs.size() == totalActivityFacilities) {
            // All failed
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(response);
        } else {
            // Partial success/fail
            return ResponseEntity.status(HttpStatus.MULTI_STATUS).body(response);
        }
    }

    @RequestMapping(value = "/staff/v1/_create", method = RequestMethod.POST)
    public ResponseEntity<ActivityFacilityUserResponse> facilityUsersV1CreatePost(@ApiParam(value = "Capture linkage of Activity Facility and staff user.", required = true) @Valid @RequestBody ActivityFacilityUserBulkRequest request) throws Exception {
        log.trace("facilityUsersV1CreatePost endpoint invoked");
        int userCount = request.getActivityFacilityUsers() != null ? request.getActivityFacilityUsers().size() : 0;
        log.info("Received request to create {} activity facility users", userCount);
        List<ActivityFacilityUser> staff = facilityUsersService.createActivityFacilityUsers(request);
        ActivityFacilityUserResponse response = ActivityFacilityUserResponse.builder()
                .activityFacilityUser(staff)
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(request.getRequestInfo(), true))
                .build();
        log.debug("Returning response with {} activity facility users", staff != null ? staff.size() : 0);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @RequestMapping(value = "/staff/v1/_update", method = RequestMethod.POST)
    public ResponseEntity<ActivityFacilityUserResponse> facilityUsersV1UpdatePost(@ApiParam(value = "Capture linkage of Project and staff user.", required = true) @Valid @RequestBody ActivityFacilityUserBulkRequest request) {
        log.trace("facilityUsersV1UpdatePost endpoint invoked");
        int userCount = request.getActivityFacilityUsers() != null ? request.getActivityFacilityUsers().size() : 0;
        log.info("Received request to update {} activity facility users", userCount);
        List<ActivityFacilityUser> activityFacilityUsers = facilityUsersService.update(request);
        ActivityFacilityUserResponse response = ActivityFacilityUserResponse.builder()
                .activityFacilityUser(activityFacilityUsers)
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(request.getRequestInfo(), true))
                .build();
        log.debug("Returning response with {} updated activity facility users", activityFacilityUsers != null ? activityFacilityUsers.size() : 0);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @RequestMapping(value = "/staff/v1/_delete", method = RequestMethod.POST)
    public ResponseEntity<ActivityFacilityUserResponse> facilityUsersV1DeletePost(@ApiParam(value = "Capture linkage of Project and staff user.", required = true) @Valid @RequestBody ActivityFacilityUserBulkRequest request) {
        log.trace("facilityUsersV1DeletePost endpoint invoked");
        int userCount = request.getActivityFacilityUsers() != null ? request.getActivityFacilityUsers().size() : 0;
        log.info("Received request to delete {} activity facility users", userCount);
        List<ActivityFacilityUser> activityFacilityUsers = facilityUsersService.delete(request);
        ActivityFacilityUserResponse response = ActivityFacilityUserResponse.builder()
                .activityFacilityUser(activityFacilityUsers)
                .responseInfo(ResponseInfoFactory
                        .createResponseInfo(request.getRequestInfo(), true))
                .build();
        log.debug("Returning response with {} deleted activity facility users", activityFacilityUsers != null ? activityFacilityUsers.size() : 0);
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(response);
    }

    @PostMapping("/test_update_activity")
    public String sendDummyTopicActivityFacility(@Valid @RequestBody ActivityFacilityBulkRequest incidentRequest) {
        log.trace("sendDummyTopicActivityFacility endpoint invoked");
        int facilityCount = incidentRequest.getActivityFacilities() != null ? incidentRequest.getActivityFacilities().size() : 0;
        log.info("Received test request to send activity facility to Kafka, count: {}", facilityCount);
        Map<String, Object> producerRecord = new HashMap<>();
        producerRecord.put("topic", "save-activity-facility-topic");
        producerRecord.put("value", incidentRequest);
        log.debug("Sending message to Kafka topic: process-audit-records");
        kafkaTemplate.send("process-audit-records", producerRecord);
        log.debug("Successfully sent test message to Kafka");
        return "Object sent!";
    }
}
