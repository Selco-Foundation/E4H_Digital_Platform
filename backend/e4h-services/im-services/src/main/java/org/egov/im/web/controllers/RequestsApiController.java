package org.egov.im.web.controllers;


import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.egov.common.contract.response.ResponseInfo;
import org.egov.im.service.IMService;
import org.egov.im.service.RmsDeduplicationService;
import org.egov.im.service.TheftNotificationService;
import org.egov.im.util.IMConstants;
import org.egov.im.util.ResponseInfoFactory;
import org.egov.im.web.models.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.util.*;

import jakarta.validation.Valid;
import org.egov.im.service.WorkflowActionFilterService;
import org.springframework.web.bind.annotation.RequestParam;
import java.util.Map;

@jakarta.annotation.Generated(value = "org.egov.codegen.SpringBootCodegen", date = "2020-07-15T11:35:33.568+05:30")

@Controller
@RequestMapping("/v2")
@Slf4j
public class RequestsApiController{

    @Autowired
    private WorkflowActionFilterService workflowActionFilterService;

    private final ObjectMapper objectMapper;

    private IMService imService;

    private ResponseInfoFactory responseInfoFactory;

    private TheftNotificationService theftNotificationService;

    private RmsDeduplicationService rmsDeduplicationService;

    @Autowired
    public RequestsApiController(ObjectMapper objectMapper, IMService imService, ResponseInfoFactory responseInfoFactory,
                                 TheftNotificationService theftNotificationService,
                                 RmsDeduplicationService rmsDeduplicationService) {
        this.objectMapper = objectMapper;
        this.imService = imService;
        this.responseInfoFactory = responseInfoFactory;
        this.theftNotificationService = theftNotificationService;
        this.rmsDeduplicationService = rmsDeduplicationService;
    }


    @RequestMapping(value="/request/_create", method = RequestMethod.POST)
    public ResponseEntity<IncidentResponse> requestsCreatePost(@Valid @RequestBody IncidentRequest request) throws IOException {
        log.trace("RequestsApiController::requestsCreatePost method invoked");
        log.info("Received create request for tenantId={}", request.getIncident().getTenantId());
        IncidentRequest enrichedReq = imService.create(request);
        ResponseInfo responseInfo = responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true);
        IncidentWrapper incidentWrapper = IncidentWrapper.builder().incident(enrichedReq.getIncident()).workflow(enrichedReq.getWorkflow()).build();
        IncidentResponse response = IncidentResponse.builder().responseInfo(responseInfo).IncidentWrappers(Collections.singletonList(incidentWrapper)).build();
        log.info("Create request completed successfully for incidentId={}", enrichedReq.getIncident().getIncidentId());
        return new ResponseEntity<>(response, HttpStatus.OK);

    }

    /**
     * Open tickets of a facility for a component (SEM 4.0 Ticket Reporting duplicate check), called
     * right after the component is chosen - creating a ticket while one is open is refused.
     */
    @RequestMapping(value="/request/_duplicateCheck", method = RequestMethod.POST)
    public ResponseEntity<DuplicateCheckResponse> requestsDuplicateCheckPost(@Valid @RequestBody DuplicateCheckRequest request) {
        log.trace("RequestsApiController::requestsDuplicateCheckPost method invoked");
        log.info("Received duplicate check for boundaryCode={} component={}", request.getBoundaryCode(), request.getComponent());
        DuplicateCheckResponse response = imService.checkDuplicates(request);
        response.setResponseInfo(responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true));
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @RequestMapping(value="/request/_search", method = RequestMethod.POST)
    public ResponseEntity<IncidentResponse> requestsSearchPost(@Valid @RequestBody RequestInfoWrapper requestInfoWrapper,
                                                              @Valid @ModelAttribute RequestSearchCriteria criteria) {
        log.trace("RequestsApiController::requestsSearchPost method invoked");
        log.info("Received search request for tenantId={}", criteria.getTenantId());
    	String tenantId = criteria.getTenantId();
        List<IncidentWrapper> incidentWrappers = imService.search(requestInfoWrapper.getRequestInfo(), criteria);
        //Map<String,Integer> dynamicData = imService.getDynamicData(tenantId);
        
        //int complaintsResolved = dynamicData.get(IMConstants.COMPLAINTS_RESOLVED);
	    //int averageResolutionTime = dynamicData.get(IMConstants.AVERAGE_RESOLUTION_TIME);
	    int complaintTypes = imService.getComplaintTypes();
        
        ResponseInfo responseInfo = responseInfoFactory.createResponseInfoFromRequestInfo(requestInfoWrapper.getRequestInfo(), true);
        IncidentResponse response = IncidentResponse.builder().responseInfo(responseInfo).IncidentWrappers(incidentWrappers).build();
        return new ResponseEntity<>(response, HttpStatus.OK);

    }

    @RequestMapping(value = "request/_plainsearch", method = RequestMethod.POST)
    public ResponseEntity<IncidentResponse> requestsPlainSearchPost(@Valid @RequestBody RequestInfoWrapper requestInfoWrapper, @Valid @ModelAttribute RequestSearchCriteria requestSearchCriteria) {
        log.trace("RequestsApiController::requestsPlainSearchPost method invoked");
        log.info("Received plain search request for tenantId={}", requestSearchCriteria.getTenantId());
        List<IncidentWrapper> incidentWrappers = imService.plainSearch(requestInfoWrapper.getRequestInfo(), requestSearchCriteria);
        ResponseInfo responseInfo = responseInfoFactory.createResponseInfoFromRequestInfo(requestInfoWrapper.getRequestInfo(), true);
        IncidentResponse response = IncidentResponse.builder().responseInfo(responseInfo).IncidentWrappers(incidentWrappers).build();
        log.info("Plain search request completed successfully, returning {} incidents", incidentWrappers.size());
        return new ResponseEntity<>(response, HttpStatus.OK);

    }

    /**
     * Bulk-updates {@code boundarycode} on {@code eg_incident_v2} for all incidents with the given {@code facility_id}.
     * Used when a facility's block (and thus facility boundary code) changes.
     */
    @RequestMapping(value = "/request/_update-boundary-by-facility", method = RequestMethod.POST)
    public ResponseEntity<IncidentBoundaryByFacilityUpdateResponse> updateIncidentBoundaryByFacility(
            @Valid @RequestBody IncidentBoundaryByFacilityUpdateRequest body) {
        log.trace("RequestsApiController::updateIncidentBoundaryByFacility method invoked");
        log.info("Received incident boundary-by-facility update for tenantId={}, facilityId={}",
                body.getTenantId(), body.getFacilityId());
        int updated = imService.syncIncidentBoundaryCodeByFacility(body);
        ResponseInfo responseInfo = responseInfoFactory.createResponseInfoFromRequestInfo(body.getRequestInfo(), true);
        IncidentBoundaryByFacilityUpdateResponse response = IncidentBoundaryByFacilityUpdateResponse.builder()
                .responseInfo(responseInfo)
                .updatedIncidents(updated)
                .build();
        log.info("Incident boundary-by-facility update completed, updatedIncidents={}", updated);
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    /**
     * Workflow's process search, minus the actions the caller may not take where this ticket is.
     *
     * Same request and response shapes as {@code /egov-workflow-v2/egov-wf/process/_search} - the
     * ticket details page points here instead, because workflow sees only a businessId and so
     * cannot know a ticket's boundary. Every query parameter is forwarded untouched.
     *
     * Presentation only: {@code ServiceRequestValidator} refuses the transition regardless.
     */
    @RequestMapping(value = "/process/_search", method = RequestMethod.POST)
    public ResponseEntity<Object> processSearchPost(@Valid @RequestBody RequestInfoWrapper requestInfoWrapper,
                                                    @RequestParam Map<String, String> queryParams) {
        return new ResponseEntity<>(
                workflowActionFilterService.searchAndFilter(requestInfoWrapper.getRequestInfo(), queryParams),
                HttpStatus.OK);
    }

    @RequestMapping(value="/request/_update", method = RequestMethod.POST)
    public ResponseEntity<IncidentResponse> requestsUpdatePost(@Valid @RequestBody IncidentRequest request) throws IOException {
        log.trace("RequestsApiController::requestsUpdatePost method invoked");
        log.info("Received update request for tenantId={}, incidentId={}", request.getIncident().getTenantId(), request.getIncident().getIncidentId());
        IncidentRequest enrichedReq = imService.update(request);
        IncidentWrapper incidentWrapper = IncidentWrapper.builder().incident(enrichedReq.getIncident()).workflow(enrichedReq.getWorkflow()).build();
        ResponseInfo responseInfo = responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true);
        IncidentResponse response = IncidentResponse.builder().responseInfo(responseInfo).IncidentWrappers(Collections.singletonList(incidentWrapper)).build();
        log.info("Update request completed successfully for incidentId={}", enrichedReq.getIncident().getIncidentId());
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @RequestMapping(value="/request/migration/_update", method = RequestMethod.POST)
    public ResponseEntity<IncidentResponse> requestsUpdatePostMigration(@Valid @RequestBody IncidentRequest request) throws IOException {
        IncidentRequest enrichedReq = imService.migrationUpdate(request);
        IncidentWrapper incidentWrapper = IncidentWrapper.builder().incident(enrichedReq.getIncident()).workflow(enrichedReq.getWorkflow()).build();
        ResponseInfo responseInfo = responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true);
        IncidentResponse response = IncidentResponse.builder().responseInfo(responseInfo).IncidentWrappers(Collections.singletonList(incidentWrapper)).build();
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @RequestMapping(value="/request/migration/v2/_update", method = RequestMethod.POST)
    public ResponseEntity<IncidentResponse> migrationV2UpdateTheftStatus(@Valid @RequestBody MigrationV2Request request) {
        log.trace("RequestsApiController::migrationV2UpdateTheftStatus method invoked");
        log.info("Received migration v2 update request for tenantId={}", request.getTenantId());
        MigrationV2Request enrichedReq = imService.migrationV2Update(request);
        ResponseInfo responseInfo = responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true);
        IncidentResponse response = IncidentResponse.builder().responseInfo(responseInfo).IncidentWrappers(Collections.emptyList()).build();
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    @RequestMapping(value="/request/_count", method = RequestMethod.POST)
    public ResponseEntity<CountResponse> requestsCountPost(@Valid @RequestBody RequestInfoWrapper requestInfoWrapper,
                                                           @Valid @ModelAttribute RequestSearchCriteria criteria) {
        log.trace("RequestsApiController::requestsCountPost method invoked");
        log.info("Received count request for tenantId={}", criteria.getTenantId());
        Integer count = imService.count(requestInfoWrapper.getRequestInfo(), criteria);
        ResponseInfo responseInfo = responseInfoFactory.createResponseInfoFromRequestInfo(requestInfoWrapper.getRequestInfo(), true);
        CountResponse response = CountResponse.builder().responseInfo(responseInfo).count(count).build();
        log.info("Count request completed successfully, count={}", count);
        return new ResponseEntity<>(response, HttpStatus.OK);

    }

    /**
     * Tells RMS whether an alert would duplicate a ticket already open at the facility, using the
     * RMSDeduplicationCategory configured on each MDMS ServiceDef.
     */
    @RequestMapping(value="/request/rms/_deduplicate", method = RequestMethod.POST)
    public ResponseEntity<RmsDeduplicationResponse> rmsDeduplicatePost(@Valid @RequestBody RmsDeduplicationRequest request) {
        RmsDeduplicationResponse response = rmsDeduplicationService.check(request);
        response.setResponseInfo(responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true));
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    /**
     * Re-publishes an incident's current DB state to the indexer-only Kafka topic
     * (skips persister). Recovery tool for a single incident that persister wrote
     * successfully but the indexer failed to reflect in Elasticsearch.
     */
    @RequestMapping(value = "/request/_reindex", method = RequestMethod.POST)
    public ResponseEntity<IncidentResponse> requestsReindexPost(@Valid @RequestBody ReindexRequest request) {
        log.trace("RequestsApiController::requestsReindexPost method invoked");
        log.info("Received reindex request for tenantId={}, incidentId={}", request.getTenantId(), request.getIncidentId());
        IncidentWrapper incidentWrapper = imService.reindex(request.getRequestInfo(), request.getTenantId(), request.getIncidentId());
        ResponseInfo responseInfo = responseInfoFactory.createResponseInfoFromRequestInfo(request.getRequestInfo(), true);
        IncidentResponse response = IncidentResponse.builder().responseInfo(responseInfo).IncidentWrappers(Collections.singletonList(incidentWrapper)).build();
        log.info("Reindex request completed successfully for incidentId={}", request.getIncidentId());
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

    /**
     * Triggers theft notification: scans for tickets in state PENDINGFORASSIGNMENT_THEFT
     * that have exceeded the threshold (from MDMS common-masters TheftNotificationThreshold)
     * since filed date, and sends SMS to CRM: "Theft ticket [Ticket No.] requires action".
     * Can be called by cron or manually.
     */
    @RequestMapping(value = "/theft-notification", method = { RequestMethod.POST })
    public ResponseEntity<Map<String, Object>> theftNotification(@Valid @RequestBody TheftNotificationRequest request) {
        log.trace("RequestsApiController::theftNotification method invoked");
        int sent = theftNotificationService.runTheftNotification(request);
        Map<String, Object> response = new HashMap<>();
        response.put("notificationsSent", sent);
        log.info("Theft notification completed, notificationsSent={}", sent);
        return new ResponseEntity<>(response, HttpStatus.OK);
    }

}
