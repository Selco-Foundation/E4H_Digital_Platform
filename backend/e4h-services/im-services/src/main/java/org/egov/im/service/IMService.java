package org.egov.im.service;


import org.apache.commons.lang.StringUtils;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;

import org.egov.im.config.IMConfiguration;
import org.egov.im.producer.Producer;
import org.egov.im.repository.IMRepository;
import org.egov.im.util.HfServiceDefs;
import org.egov.im.util.IMUtils;
import org.egov.im.util.MDMSUtils;
import org.egov.im.util.OnHoldSystemFunctional;
import org.egov.im.validator.ServiceRequestValidator;
import org.egov.im.web.models.*;
import org.egov.im.web.models.workflow.ProcessInstance;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.util.CollectionUtils;

import java.util.*;

import lombok.extern.slf4j.Slf4j;

import static org.egov.im.util.IMConstants.APPLY_RMS_DEVICE;
import static org.egov.im.util.IMConstants.TICKET_TYPE_RMS;
@Slf4j
@org.springframework.stereotype.Service
public class IMService {

    private EnrichmentService enrichmentService;

    private UserService userService;

    private WorkflowService workflowService;

    private ServiceRequestValidator serviceRequestValidator;

    private ServiceRequestValidator validator;

    private Producer producer;

    private IMConfiguration config;

    private IMRepository repository;

    private MDMSUtils mdmsUtils;

    private IMUtils imUtils;

    private LocalizationService localizationService;

    private BoundaryService boundaryService;

    private RmsStatusUpdateService rmsStatusUpdateService;

    private RmsInactiveIncidentService rmsInactiveIncidentService;

    private SemAnalyticsService semAnalyticsService;

    private DuplicateCheckService duplicateCheckService;

    private ActionResponseService actionResponseService;

    @Value("#{'${workflow.ticket.open.statuses}'.split(',')}")
    private Set<String> openTicketStatuses;

    private final String UNINSTALLED = "UNINSTALLED";

    private final String ACTIVE = "ACTIVE";
    private final String REINSTALL = "Reinstall";
    private final String UNINSTALL = "Uninstall";

    @Autowired
    public IMService(
            EnrichmentService enrichmentService, UserService userService, WorkflowService workflowService,
            ServiceRequestValidator serviceRequestValidator, ServiceRequestValidator validator, Producer producer,
            IMConfiguration config, IMRepository repository, MDMSUtils mdmsUtils, IMUtils imUtils,
            LocalizationService localizationService, BoundaryService boundaryService,
            RmsStatusUpdateService rmsStatusUpdateService, RmsInactiveIncidentService rmsInactiveIncidentService,
            SemAnalyticsService semAnalyticsService, DuplicateCheckService duplicateCheckService,
            ActionResponseService actionResponseService
    ) {
        this.enrichmentService = enrichmentService;
        this.userService = userService;
        this.workflowService = workflowService;
        this.serviceRequestValidator = serviceRequestValidator;
        this.validator = validator;
        this.producer = producer;
        this.config = config;
        this.repository = repository;
        this.mdmsUtils = mdmsUtils;
        this.imUtils = imUtils;
        this.localizationService = localizationService;
        this.boundaryService = boundaryService;
        this.rmsStatusUpdateService = rmsStatusUpdateService;
        this.rmsInactiveIncidentService = rmsInactiveIncidentService;
        this.semAnalyticsService = semAnalyticsService;
        this.duplicateCheckService = duplicateCheckService;
        this.actionResponseService = actionResponseService;
    }

    /**
     * Open tickets of a facility for a component, checked right after the reporter picks the
     * component - none for a support request component.
     */
    public DuplicateCheckResponse checkDuplicates(DuplicateCheckRequest request) {
        log.trace("IMService::checkDuplicates method invoked");
        IncidentRequest mdmsRequest = IncidentRequest.builder()
                .requestInfo(request.getRequestInfo())
                .incident(Incident.builder().tenantId(request.getTenantId()).build())
                .build();
        Object mdmsData = mdmsUtils.mDMSCall(mdmsRequest);
        boolean applicable = duplicateCheckService.isApplicable(request.getComponent(), mdmsData);
        List<DuplicateTicket> duplicates = applicable
                ? duplicateCheckService.toDuplicateTickets(duplicateCheckService.findOpenTickets(
                        request.getTenantId(), request.getBoundaryCode(), request.getComponent()))
                : Collections.emptyList();
        return DuplicateCheckResponse.builder()
                .duplicateCheckApplicable(applicable)
                .duplicates(duplicates)
                .build();
    }


    /**
     * The RMS Device flow (#3376) is chosen by the ticket's type, not by who raised it: a ticket whose
     * resolved incidentType is RMS Device starts with APPLY_RMS_DEVICE, so it goes to the Tech PoC after
     * the CRM assigns it, whatever action the client sent. Runs after {@link #applyPrimaryObservation},
     * which sets the type of a facility user's ticket.
     */
    static void applyIntakeAction(IncidentRequest request) {
        String incidentType = request.getIncident().getIncidentType();
        if (incidentType == null || !TICKET_TYPE_RMS.equalsIgnoreCase(incidentType.trim())) {
            return;
        }
        if (request.getWorkflow() == null) {
            request.setWorkflow(Workflow.builder().build());
        }
        if (!APPLY_RMS_DEVICE.equals(request.getWorkflow().getAction())) {
            log.info("Ticket of type {} starts with {} (client sent {})", incidentType, APPLY_RMS_DEVICE,
                    request.getWorkflow().getAction());
            request.getWorkflow().setAction(APPLY_RMS_DEVICE);
        }
    }

    /**
     * A facility user ticket (SEM 4.0 Ticket Reporting) sends a component and observations: its
     * incidentType and incidentSubType are those of the observation of highest priority (menuPath and
     * serviceCode of its Incident.ServiceDefs entry), whatever the payload says. Invalid observations
     * are left to the validator.
     */
    private void applyPrimaryObservation(IncidentRequest request, Object mdmsData) {
        Incident incident = request.getIncident();
        if (StringUtils.isBlank(incident.getComponent())) {
            return;
        }
        HfServiceDefs.primaryObservation(mdmsData, incident).ifPresent(entry -> {
            incident.setIncidentType(String.valueOf(entry.get(HfServiceDefs.MENU_PATH)));
            incident.setIncidentSubType(String.valueOf(entry.get(HfServiceDefs.SERVICE_CODE)));
            log.info("Ticket type set from component {}: incidentType={} incidentSubType={}",
                    incident.getComponent(), incident.getIncidentType(), incident.getIncidentSubType());
        });
    }

    /**
     * Creates a complaint in the system
     * @param request The service request containg the complaint information
     * @return
     */
    public IncidentRequest create(IncidentRequest request){
        log.trace("IMService::create method invoked");
        log.info("Creating incident for tenantId={}", request.getIncident().getTenantId());
        String tenantId = request.getIncident().getTenantId();
        log.trace("Fetching MDMS data for create request");
        Object mdmsData = mdmsUtils.mDMSCall(request);
        applyPrimaryObservation(request, mdmsData);
        applyIntakeAction(request);
        log.trace("Validating create request");
        validator.validateCreate(request, mdmsData);
        log.trace("Fetching boundary from boundaryCode");

        // Get facility details in order to get facility status before ticket creation
        // System reinstallation process
        Map<String, Object> facilityDetails = enrichmentService.getFacilityDetailsFromBoundaryCode(request);
        if(facilityDetails !=null && !facilityDetails.isEmpty()){
            String facilityCategory = (String) facilityDetails.get("facility_category");
            if (facilityCategory !=null){
                request.getIncident().setFacilityCategory(facilityCategory);
            }
            String facilityStatus = (String) facilityDetails.get("facility_status");
            if (facilityStatus !=null){
                if (facilityStatus.trim().equalsIgnoreCase(UNINSTALLED) && !request.getIncident().getIncidentType().equalsIgnoreCase(REINSTALL)){
                    throw new CustomException("CREATION_ERROR", "The facility status is UNINSTALLED, then the only available issue type should be Reinstall");
                }

                if (facilityStatus.trim().equalsIgnoreCase(UNINSTALLED) && request.getIncident().getIncidentType().equalsIgnoreCase(REINSTALL)
                        && !request.getIncident().getSystemFunctional().equalsIgnoreCase("NON_FUNCTIONAL")){
                    throw new CustomException("CREATION_ERROR", "Reinstall request cannot be raised while System Functional is Functional");
                }

                if (facilityStatus.trim().equalsIgnoreCase(ACTIVE) && request.getIncident().getIncidentType().equalsIgnoreCase(REINSTALL)){
                    throw new CustomException("CREATION_ERROR", "Reinstall can be raised only for facilities with an uninstalled solar system.");
                }
            }

        }

        // System uninstallation process
        if(request.getIncident().getIncidentType() !=null && request.getIncident().getIncidentType().trim().equalsIgnoreCase(UNINSTALL)){
            if (!"FUNCTIONAL".equalsIgnoreCase(request.getIncident().getSystemFunctional())){
                throw new CustomException("CREATION_ERROR", "Uninstall request cannot be raised while System Functional is Non Functional");
            }

            // Search if that facility with boundary code has open tickets or not
            RequestSearchCriteria searchCriteria = RequestSearchCriteria.builder()
                    .tenantId(request.getIncident().getTenantId())
                    .boundaryCode(request.getIncident().getBoundaryCode())
                    .applicationStatus(openTicketStatuses)
                    .build();
            List<IncidentWrapper> incidentWrappers = search(request.getRequestInfo(), searchCriteria);

            // Check if Given the health facility has any open ticket in a non-closed state
            if (incidentWrappers != null && !incidentWrappers.isEmpty()){
                throw new CustomException("INVALID_CREATION","Uninstall request cannot be raised while other tickets are open for this facility");
            }

        }

        // A ticket reported with a component is checked by facility + component (SEM 4.0 Ticket
        // Reporting); any other ticket keeps the facility + incidentType + incidentSubType check.
        boolean componentReported = StringUtils.isNotBlank(request.getIncident().getComponent());
        List<IncidentWrapper> incidentWrappers = null;
        if (componentReported) {
            duplicateCheckService.checkOnCreate(request, mdmsData);
        } else {
            RequestSearchCriteria searchCriteria = RequestSearchCriteria.builder()
                    .tenantId(request.getIncident().getTenantId())
                    .boundaryCode(request.getIncident().getBoundaryCode())
                    .applicationStatus(openTicketStatuses)
                    .incidentType(new HashSet<>(Collections.singletonList(request.getIncident().getIncidentType())))
                    .incidentSubType(new HashSet<>(Collections.singletonList(request.getIncident().getIncidentSubType())))
                    .build();
            incidentWrappers = search(request.getRequestInfo(), searchCriteria);
        }
        Boundary boundary = boundaryService.fetchBoundaryFromBoundaryCode(request.getRequestInfo(), request.getIncident().getBoundaryCode(), request.getIncident().getTenantId());
        if (boundary == null) {
            log.error("Boundary data not found for code: {}", request.getIncident().getBoundaryCode());
            throw new CustomException("BOUNDARY_DATA_NOT_FOUND", "Boundary data not found for code " + request.getIncident().getBoundaryCode());
        }
        log.trace("Enriching create request");
        enrichmentService.enrichCreateRequest(request, boundary);
        log.trace("Checking for potential duplicates");

        if (!componentReported) {
            boolean isDuplicate = incidentWrappers != null && !incidentWrappers.isEmpty();
            request.getIncident().setPotentialDuplicate(isDuplicate);
        }
        log.debug("Potential duplicate check completed, isDuplicate={}", request.getIncident().isPotentialDuplicate());

        String startingStatus = request.getIncident().getApplicationStatus();
        log.info("Updating workflow status for incident creation");
        IncidentRequestWrapper wrapper = IncidentRequestWrapper.builder()
                .incidentRequest(request)
                .indexView(new IndexView())
                .build();
        ProcessInstance updatedProcessInstance = workflowService.updateWorkflowStatus(wrapper, mdmsData);
        ProcessInstance trimmedUpdatedProcessInstance = imUtils.trimRolesFromProcessInstance(updatedProcessInstance);
        log.trace("Publishing incident to create topic");
        producer.push(tenantId,config.getCreateTopic(),wrapper.getIncidentRequest());
        wrapper.setProcessInstance(trimmedUpdatedProcessInstance);
        log.trace("Enriching fields for indexing");
        enrichmentService.enrichFieldsForIndexing(wrapper, boundary, true);
        log.trace("Publishing incident to indexer topic");
        producer.push(tenantId,config.getCreateTopicIndexer(),wrapper);
        log.trace("Enriching fields for audit indexing");
        enrichmentService.enrichFieldsForAuditIndexing(wrapper,startingStatus);
        log.trace("Publishing incident to audit indexer topic");
        producer.push(tenantId,config.getAuditCreateTopicIndexer(),wrapper);
        log.info("Incident created successfully with incidentId={}", request.getIncident().getIncidentId());

        // Insert into facility_rms_inactive_incident for RMS/Theft tickets (one record per incident).
        try {
            rmsInactiveIncidentService.onIncidentCreated(request);
        } catch (Exception e) {
            log.error("Failed to sync facility_rms_inactive_incident for incidentId={}", request.getIncident().getIncidentId(), e);
        }

        // Publish SEM user-analytics event for the indexer.
        semAnalyticsService.publishEvent(request, boundary);

        return request;
    }


    /**
     * Searches the complaints in the system based on the given criteria
     * @param requestInfo The requestInfo of the search call
     * @param criteria The search criteria containg the params on which to search
     * @return
     */
    public List<IncidentWrapper> search(RequestInfo requestInfo, RequestSearchCriteria criteria){
        log.trace("IMService::search method invoked");
        log.info("Searching incidents with criteria tenantId={}", criteria.getTenantId());
        log.trace("Validating search criteria");
        validator.validateSearch(requestInfo, criteria);

        log.trace("Enriching search request");
        enrichmentService.enrichSearchRequest(requestInfo, criteria);

        if(criteria.isEmpty()) {
            log.debug("Search criteria is empty, returning empty list");
            return new ArrayList<>();
        }

        if(criteria.getMobileNumber()!=null && CollectionUtils.isEmpty(criteria.getUserIds())) {
            log.debug("Mobile number provided but no userIds found, returning empty list");
            return new ArrayList<>();
        }

        criteria.setIsPlainSearch(false);
        log.trace("Fetching incidents from repository");
        List<IncidentWrapper> incidentWrappers = repository.getIncidentWrappers(criteria);
        log.debug("Found {} incidents from repository", incidentWrappers != null ? incidentWrappers.size() : 0);

        if(CollectionUtils.isEmpty(incidentWrappers)) {
            log.debug("No incidents found, returning empty list");
            return new ArrayList<>();
        }

         //to add later
        //userService.enrichUsers(serviceWrappers);
        log.trace("Enriching workflow for incidents");
        List<IncidentWrapper> enrichedServiceWrappers = workflowService.enrichWorkflow(requestInfo,incidentWrappers);
        log.debug("Sorting {} incidents by createdTime desc", enrichedServiceWrappers.size());
        Map<Long, List<IncidentWrapper>> sortedWrappers = new TreeMap<>(Collections.reverseOrder());
        for(IncidentWrapper svc : enrichedServiceWrappers){
            if(sortedWrappers.containsKey(svc.getIncident().getAuditDetails().getCreatedTime())){
                sortedWrappers.get(svc.getIncident().getAuditDetails().getCreatedTime()).add(svc);
            }else{
                List<IncidentWrapper> incidentWrapperList = new ArrayList<>();
                incidentWrapperList.add(svc);
                sortedWrappers.put(svc.getIncident().getAuditDetails().getCreatedTime(), incidentWrapperList);
            }
        }
        List<IncidentWrapper> sortedServiceWrappers = new ArrayList<>();
        for(Long createdTimeDesc : sortedWrappers.keySet()){
            sortedServiceWrappers.addAll(sortedWrappers.get(createdTimeDesc));
        }
        log.info("Search completed, returning {} incidents", sortedServiceWrappers.size());
        return sortedServiceWrappers;
    }


    /**
     * Updates the complaint (used to forward the complaint from one application status to another)
     * @param request The request containing the complaint to be updated
     * @return
     */
    public IncidentRequest update(IncidentRequest request){
        log.trace("IMService::update method invoked");
        log.info("Updating incident tenantId={} incidentId={} currentStatus={}",
                request.getIncident().getTenantId(), request.getIncident().getIncidentId(),
                request.getIncident().getApplicationStatus());
        String tenantId = request.getIncident().getTenantId();
        log.trace("Fetching MDMS data for update request");
        Object mdmsData = mdmsUtils.mDMSCall(request);
        log.trace("Validating update request");
        Incident stored = validator.validateUpdate(request, mdmsData);
        actionResponseService.apply(request, stored);

        String boundaryCode = request.getIncident().getBoundaryCode();
        if (boundaryCode != null && !boundaryCode.isEmpty()) {
            Map<String, Object> facilityDetails = enrichmentService.getFacilityDetailsFromBoundaryCode(request);
            if (facilityDetails != null && !facilityDetails.isEmpty()) {
                String facilityCategory = (String) facilityDetails.get("facility_category");
                if (facilityCategory != null) {
                    request.getIncident().setFacilityCategory(facilityCategory);
                }
            }
        }

        log.trace("Enriching update request");
        if (request.getIncident().getWarrantyStatus() == null) {
            request.getIncident().setWarrantyStatus(WarrantyStatus.WITHIN_WARRANTY);
        }
        if (request.getWorkflow() != null
                && request.getWorkflow().getAction() != null
                && request.getWorkflow().getAction().equalsIgnoreCase("OUT_OF_WARRANTY")) {
            request.getIncident().setWarrantyStatus(WarrantyStatus.OUT_OF_WARRANTY);
        }
        log.trace("Enriching update request");
        enrichmentService.enrichUpdateRequest(request);
        // Resolved before the transition, not after it: the indexer replaces the whole ticket document,
        // so indexing without the boundary would strip Data.incident.boundary and drop the ticket out of
        // every jurisdiction-scoped inbox. Better to refuse the update, as create does, than to commit a
        // transition whose index write we already know is wrong.
        Boundary boundary = boundaryService.fetchBoundaryFromBoundaryCode(
                request.getRequestInfo(), request.getIncident().getBoundaryCode(), request.getIncident().getTenantId()
        );
        if (boundary == null) {
            log.error("Boundary data not found for code: {}", request.getIncident().getBoundaryCode());
            throw new CustomException("BOUNDARY_DATA_NOT_FOUND", "Boundary data not found for code " + request.getIncident().getBoundaryCode());
        }
        String startingStatus = request.getIncident().getApplicationStatus();
        log.info("Updating workflow status for incident update");
        IncidentRequestWrapper wrapper = IncidentRequestWrapper.builder()
                .incidentRequest(request)
                .indexView(new IndexView())
                .build();
        ProcessInstance updatedProcessInstance = workflowService.updateWorkflowStatus(wrapper, mdmsData);
        ProcessInstance trimmedUpdatedProcessInstance = imUtils.trimRolesFromProcessInstance(updatedProcessInstance);

        // systemFunctional is ON_HOLD while the ticket is in OUT_OF_WARRANTY_ON_HOLD, restored once it leaves
        if (updatedProcessInstance != null && updatedProcessInstance.getState() != null) {
            OnHoldSystemFunctional.apply(request.getIncident(), updatedProcessInstance.getState().getApplicationStatus());
        }

        // System uninstallation process
        // HCR cannot only create ticket for other issue type if uninstall ticket status is PENDINGRESOLUTION
        if(request.getIncident().getIncidentType() !=null && request.getIncident().getIncidentType().trim().equalsIgnoreCase(UNINSTALL)
                && updatedProcessInstance.getState() != null && updatedProcessInstance.getState().getApplicationStatus()!=null
                && updatedProcessInstance.getState().getApplicationStatus().equals("PENDINGRESOLUTION")){

            String facilityId = imUtils.extractFacilityCode(boundaryCode);
            request.getIncident().setSystemFunctional("NON_FUNCTIONAL");
            Map<String, Object> facility = new HashMap<>();
            Map<String, Object> facilityUpdate = new HashMap<>();
            facilityUpdate.put("tenant_id", tenantId);
            facilityUpdate.put("facility_status", UNINSTALLED);
            facilityUpdate.put("facility_id", facilityId);
            facility.put("FacilityUpdate", facilityUpdate);
            producer.push(tenantId,config.getUpdateFacilityTopic(), facility);

        }

        // Handle the case where, when the ticket is of type UNINSTALL and the status is REJECTED(After user decline ticket) and
        // when the ticket is of type REINSTALL and the status is RESOLVED, then set HF status to ACTIVE and System functional to FUNCTIONAL
        if (updatedProcessInstance != null) {
            String incidentType = request.getIncident().getIncidentType();
            String status = updatedProcessInstance.getState().getApplicationStatus();
            boolean shouldUpdate = (UNINSTALL.equalsIgnoreCase(incidentType) && "REJECTED".equals(status)) || (REINSTALL.equalsIgnoreCase(incidentType) && "RESOLVED".equals(status));
            if (shouldUpdate) {
                request.getIncident().setSystemFunctional("FUNCTIONAL");
                String facilityId = imUtils.extractFacilityCode(request.getIncident().getBoundaryCode());
                Map<String, Object> facilityUpdate = Map.of(
                        "tenant_id", tenantId,
                        "facility_status", ACTIVE,
                        "facility_id", facilityId
                );

                Map<String, Object> facility = Map.of(
                        "FacilityUpdate", facilityUpdate
                );
                producer.push(tenantId, config.getUpdateFacilityTopic(), facility);
            }
        }

        log.trace("Publishing incident to update topic");
        producer.push(tenantId,config.getUpdateTopic(),wrapper.getIncidentRequest());
        wrapper.setProcessInstance(trimmedUpdatedProcessInstance);
        log.trace("Enriching fields for indexing");
        enrichmentService.enrichFieldsForIndexing(wrapper, boundary);
        log.trace("Updating business service");
        imUtils.updateBusinessService(wrapper,mdmsData);
        log.trace("Publishing incident to indexer topic");
        producer.push(tenantId,config.getUpdateTopicIndexer(),wrapper);
        log.trace("Enriching fields for audit indexing");
        enrichmentService.enrichFieldsForAuditIndexing(wrapper,startingStatus);
        log.trace("Publishing incident to audit indexer topic");
        producer.push(tenantId,config.getAuditCreateTopicIndexer(),wrapper);

        // Notify RMS when ticket status is moved to a closed state.
        rmsStatusUpdateService.notifyRmsOnStatusUpdate(request);

        // Sync facility_rms_inactive_incident: insert on re-open, delete when resolved/declined/closed.
        String workflowAction = request.getWorkflow() != null ? request.getWorkflow().getAction() : null;
        try {
            rmsInactiveIncidentService.onIncidentUpdated(request, workflowAction);
        } catch (Exception e) {
            log.error("Failed to sync facility_rms_inactive_incident for incidentId={}", request.getIncident().getIncidentId(), e);
        }

        // Publish SEM user-analytics event for the indexer.
        semAnalyticsService.publishEvent(request, boundary);

        return request;
    }

    public IncidentRequest migrationUpdate(IncidentRequest request){
        String tenantId = request.getIncident().getTenantId();
        IncidentRequestWrapper wrapper = IncidentRequestWrapper.builder()
                .incidentRequest(request)
                .indexView(new IndexView())
                .build();
        producer.push(tenantId,config.getUpdateTopic(),wrapper.getIncidentRequest());
        return request;
    }

    public MigrationV2Request migrationV2Update(MigrationV2Request request){
        String tenantId = request.getTenantId();
        RequestSearchCriteria criteria = RequestSearchCriteria.builder().tenantId("in").applicationStatus(Set.of("PENDINGFORASSIGNMENT")).incidentType(Set.of("RMS Device")).build();
        List<IncidentWrapper> response = search(request.getRequestInfo(), criteria);
        if(response !=null && !response.isEmpty()){
            for (IncidentWrapper wrapper: response){
                wrapper.getIncident().setApplicationStatus("PENDINGFORASSIGNMENT_RMS_DEVICE");
                producer.push(tenantId,config.getUpdateMigrationTopic(),wrapper);
            }
        }

//        RequestSearchCriteria criteriaSparePart = RequestSearchCriteria.builder().tenantId("in").applicationStatus(Set.of("PENDING_ASSIGNMENT_SPARE_PART_NEEDED")).build();
//        List<IncidentWrapper> responseSparePart = search(request.getRequestInfo(), criteriaSparePart);
//        if(responseSparePart !=null && !responseSparePart.isEmpty()){
//            for (IncidentWrapper wrapper: responseSparePart){
//                wrapper.getIncident().setApplicationStatus("PENDING_RESOLUTION_SPARE_PART_NEEDED");
//                producer.push(tenantId,config.getUpdateMigrationTopic(),wrapper);
//            }
//        }
        return request;
    }

    /**
     * Returns the total number of comaplaints matching the given criteria
     * @param requestInfo The requestInfo of the search call
     * @param criteria The search criteria containg the params for which count is required
     * @return
     */
    public Integer count(RequestInfo requestInfo, RequestSearchCriteria criteria){
        log.trace("IMService::count method invoked");
        log.info("Counting incidents with criteria tenantId={}", criteria.getTenantId());
        criteria.setIsPlainSearch(false);
        log.trace("Fetching count from repository");
        Integer count = repository.getCount(criteria);
        log.info("Count query completed, result={}", count);
        return count;
    }


    public List<IncidentWrapper> plainSearch(RequestInfo requestInfo, RequestSearchCriteria criteria) {
        log.trace("IMService::plainSearch method invoked");
        log.info("Plain searching incidents with criteria tenantId={}", criteria.getTenantId());
        log.trace("Validating plain search criteria");
        validator.validatePlainSearch(criteria);

        criteria.setIsPlainSearch(true);
        log.debug("Setting default limit and offset if not provided");
        if(criteria.getLimit()==null)
            criteria.setLimit(config.getDefaultLimit());

        if(criteria.getOffset()==null)
            criteria.setOffset(config.getDefaultOffset());

        if(criteria.getLimit()!=null && criteria.getLimit() > config.getMaxLimit())
            criteria.setLimit(config.getMaxLimit());

        log.trace("Fetching incidents from repository");
        List<IncidentWrapper> incidentWrappers = repository.getIncidentWrappers(criteria);
        log.debug("Found {} incidents from repository", incidentWrappers != null ? incidentWrappers.size() : 0);

        if(CollectionUtils.isEmpty(incidentWrappers)){
            log.debug("No incidents found, returning empty list");
            return new ArrayList<>();
        }

        log.trace("Enriching users for incidents");
        userService.enrichUsers(incidentWrappers);
        log.trace("Enriching workflow for incidents");
        List<IncidentWrapper> enrichedServiceWrappers = workflowService.enrichWorkflow(requestInfo, incidentWrappers);

        log.debug("Sorting {} incidents by createdTime desc", enrichedServiceWrappers.size());
        Map<Long, List<IncidentWrapper>> sortedWrappers = new TreeMap<>(Collections.reverseOrder());
        for(IncidentWrapper svc : enrichedServiceWrappers){
            if(sortedWrappers.containsKey(svc.getIncident().getAuditDetails().getCreatedTime())){
                sortedWrappers.get(svc.getIncident().getAuditDetails().getCreatedTime()).add(svc);
            }else{
                List<IncidentWrapper> serviceWrapperList = new ArrayList<>();
                serviceWrapperList.add(svc);
                sortedWrappers.put(svc.getIncident().getAuditDetails().getCreatedTime(), serviceWrapperList);
            }
        }
        List<IncidentWrapper> sortedIncidentWrappers = new ArrayList<>();
        for(Long createdTimeDesc : sortedWrappers.keySet()){
        	sortedIncidentWrappers.addAll(sortedWrappers.get(createdTimeDesc));
        }
        log.info("Plain search completed, returning {} incidents", sortedIncidentWrappers.size());
        return sortedIncidentWrappers;
    }


	public int getComplaintTypes() {
		
		return Integer.valueOf(config.getComplaintTypes());
	}

	/**
	 * Updates {@code boundarycode} on every incident row in {@code eg_incident_v2} for the given facility.
	 * Intended to be called after a facility block / facility-boundary-code change (e.g. from facility-service).
	 */
	public int syncIncidentBoundaryCodeByFacility(IncidentBoundaryByFacilityUpdateRequest body) {
		log.trace("IMService::syncIncidentBoundaryCodeByFacility method invoked");
		if (body.getRequestInfo() == null || body.getRequestInfo().getUserInfo() == null) {
			throw new CustomException("INVALID_REQUEST", "RequestInfo with userInfo is required");
		}
		validateFacilityAdminOrSystemUser(body.getRequestInfo());

		String modifiedBy = body.getRequestInfo().getUserInfo().getUuid();
		if (modifiedBy == null || modifiedBy.isBlank()) {
			modifiedBy = body.getRequestInfo().getUserInfo().getUserName();
		}
		if (modifiedBy == null || modifiedBy.isBlank()) {
			modifiedBy = "SYSTEM";
		}

		int updated = repository.updateIncidentBoundaryCodeByFacility(
				body.getTenantId(),
				body.getFacilityId(),
				body.getNewBoundaryCode(),
				body.getNewBlockCode(),
				modifiedBy
		);
		log.info("syncIncidentBoundaryCodeByFacility completed, updatedIncidents={}", updated);
		return updated;
	}

	/**
	 * Re-publishes an incident's CURRENT database state to the indexer-only Kafka topic
	 * (does not touch the persister topic and does not perform a workflow transition).
	 * Recovery tool for when persister succeeded but the indexer failed to write a
	 * given incident to Elasticsearch, leaving it stale.
	 */
	public IncidentWrapper reindex(RequestInfo requestInfo, String tenantId, String incidentId) {
		log.trace("IMService::reindex method invoked");
		log.info("Reindexing incident tenantId={} incidentId={}", tenantId, incidentId);

		RequestSearchCriteria criteria = RequestSearchCriteria.builder()
				.tenantId(tenantId)
				.incidentId(incidentId)
				.build();
		List<IncidentWrapper> incidentWrappers = search(requestInfo, criteria);
		if (CollectionUtils.isEmpty(incidentWrappers)) {
			throw new CustomException("INCIDENT_NOT_FOUND", "No incident found for incidentId " + incidentId);
		}
		IncidentWrapper incidentWrapper = incidentWrappers.get(0);
		Incident incident = incidentWrapper.getIncident();

		IncidentRequest incidentRequest = IncidentRequest.builder()
				.requestInfo(requestInfo)
				.incident(incident)
				.workflow(incidentWrapper.getWorkflow())
				.build();

		log.trace("Fetching MDMS data for reindex");
		Object mdmsData = mdmsUtils.mDMSCall(incidentRequest);

		String boundaryCode = incident.getBoundaryCode();
		if (boundaryCode != null && !boundaryCode.isEmpty()) {
			Map<String, Object> facilityDetails = enrichmentService.getFacilityDetailsFromBoundaryCode(incidentRequest);
			if (facilityDetails != null && !facilityDetails.isEmpty()) {
				String facilityCategory = (String) facilityDetails.get("facility_category");
				if (facilityCategory != null) {
					incident.setFacilityCategory(facilityCategory);
				}
			}
		}

		IncidentRequestWrapper wrapper = IncidentRequestWrapper.builder()
				.incidentRequest(incidentRequest)
				.indexView(new IndexView())
				.build();

		log.trace("Fetching current process instance for reindex");
		ProcessInstance currentProcessInstance = workflowService.getLatestProcessInstance(tenantId, incidentId, requestInfo);
		wrapper.setProcessInstance(imUtils.trimRolesFromProcessInstance(currentProcessInstance));

		log.trace("Enriching total SLA for reindex");
		workflowService.enrichTotalSlaForResync(wrapper, currentProcessInstance, mdmsData);

		Boundary boundary = boundaryService.fetchBoundaryFromBoundaryCode(requestInfo, incident.getBoundaryCode(), tenantId);
		if (boundary == null) {
			// Publishing anyway would replace the indexed ticket with one that has no boundary - the
			// opposite of what a reindex is for. Leave the current document in place.
			log.error("Reindex skipped for incidentId={}: boundary data not found for code {}", incidentId, incident.getBoundaryCode());
			throw new CustomException("BOUNDARY_DATA_NOT_FOUND", "Boundary data not found for code " + incident.getBoundaryCode());
		}
		log.trace("Enriching fields for indexing (reindex)");
		enrichmentService.enrichFieldsForIndexing(wrapper, boundary);

		log.trace("Updating business service (reindex)");
		imUtils.updateBusinessService(wrapper, mdmsData);

		log.trace("Publishing incident to indexer topic only (reindex)");
		producer.push(tenantId, config.getUpdateTopicIndexer(), wrapper);
		log.info("Reindex completed for incidentId={}", incidentId);

		return incidentWrapper;
	}

	private void validateFacilityAdminOrSystemUser(RequestInfo requestInfo) {
		User user = requestInfo.getUserInfo();
		if (user.getRoles() == null || user.getRoles().isEmpty()) {
			throw new CustomException("INSUFFICIENT_PRIVILEGES",
					"Only FACILITY_ADMIN or SYSTEM_USER can sync incident boundaries");
		}
		boolean allowed = user.getRoles().stream()
				.anyMatch(r -> r.getCode() != null
						&& ("FACILITY_ADMIN".equalsIgnoreCase(r.getCode()) || "SYSTEM_USER".equalsIgnoreCase(r.getCode())));
		if (!allowed) {
			throw new CustomException("INSUFFICIENT_PRIVILEGES",
					"Only FACILITY_ADMIN or SYSTEM_USER can sync incident boundaries");
		}
	}
}
