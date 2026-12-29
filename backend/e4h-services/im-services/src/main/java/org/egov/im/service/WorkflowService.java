package org.egov.im.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.jayway.jsonpath.JsonPath;
import lombok.Getter;
import lombok.extern.slf4j.Slf4j;
import org.apache.commons.lang3.StringUtils;
import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.User;
import org.egov.im.config.IMConfiguration;
import org.egov.im.repository.ServiceRequestRepository;
import org.egov.im.util.BusinessHoursUtil;
import org.egov.im.util.IMConstants;
import org.egov.im.util.IMUtils;
import org.egov.im.util.MDMSUtils;
import org.egov.im.util.VendorOrganisationUtil;
import org.egov.im.web.models.*;
import org.egov.im.web.models.workflow.*;
import org.egov.tracer.model.CustomException;
import org.egov.tracer.model.ServiceCallException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.util.CollectionUtils;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

import static org.egov.im.util.IMConstants.*;

@org.springframework.stereotype.Service
@Slf4j
public class WorkflowService {

    private IMConfiguration imConfiguration;

    private ServiceRequestRepository repository;

    private ObjectMapper mapper;

    private NotificationService notificationService;
    private MDMSUtils mdmsUtils;

    private SLAService slaService;

    private IMUtils imUtils;

    private VendorOrganisationUtil vendorOrganisationUtil;

    private CurrentOwnerService currentOwnerService;

    private static final Map<Priority, String> PRIORITY_BUSINESS_SERVICE_MAP = Map.of(
            Priority.HIGH, IM_BUSINESSSERVICE_HIGH,
            Priority.MEDIUM, IM_BUSINESSSERVICE_MEDIUM,
            Priority.LOW, IM_BUSINESSSERVICE_LOW
    );

    @Getter
    private List<State> states;

    @Autowired
    public WorkflowService(IMConfiguration imConfiguration,
                           ServiceRequestRepository repository,
                           ObjectMapper mapper, NotificationService notificationService, MDMSUtils mdmsUtils, SLAService slaService,
                           CurrentOwnerService currentOwnerService, IMUtils imUtils, VendorOrganisationUtil vendorOrganisationUtil) {
        this.imConfiguration = imConfiguration;
        this.repository = repository;
        this.mapper = mapper;
        this.notificationService = notificationService;
        this.mdmsUtils = mdmsUtils;
        this.slaService = slaService;
        this.currentOwnerService = currentOwnerService;
        this.imUtils = imUtils;
        this.vendorOrganisationUtil = vendorOrganisationUtil;
    }

    /**
     * The BusinessService of the request's ticket. A ticket already in the workflow keeps the one it was
     * raised on, as egov-workflow-v2 does, even when the priority of its issue has changed since. The
     * priority decides for a new ticket, and for an old one still on the single "Incident" service.
     */
    public BusinessService getBusinessService(IncidentRequest incidentRequest, Priority priority) {
        log.trace("WorkflowService::getBusinessService method invoked");
        String tenantId = incidentRequest.getIncident().getTenantId();
        String businessService = currentBusinessService(incidentRequest)
                .orElseGet(() -> PRIORITY_BUSINESS_SERVICE_MAP.getOrDefault(priority, IM_BUSINESSSERVICE));
        log.info("Fetching business service for tenant: {}, priority: {}, businessService: {}",
                tenantId, priority, businessService);
        return getBusinessServiceByName(incidentRequest.getRequestInfo(), tenantId, businessService);
    }

    /** The priority business service the ticket is on in the workflow, if any. */
    private Optional<String> currentBusinessService(IncidentRequest incidentRequest) {
        Incident incident = incidentRequest.getIncident();
        if (incident.getIncidentId() == null) {
            return Optional.empty();
        }
        return findLatestProcessInstance(incident.getTenantId(), incident.getIncidentId(), incidentRequest.getRequestInfo())
                .map(ProcessInstance::getBusinessService)
                .filter(PRIORITY_BUSINESS_SERVICE_MAP::containsValue);
    }

    /**
     * Fetches a BusinessService definition (states, their actions and the roles on them) by name.
     * <p>
     * Unlike {@link #getBusinessService(IncidentRequest, Priority)} this needs no incident, so a
     * batch caller can load each of the incident business services once instead of per ticket.
     * Leaves {@link #states} alone: only a real transition should publish that.
     */
    public BusinessService getBusinessServiceByName(RequestInfo requestInfo, String tenantId, String businessService) {
        log.trace("WorkflowService::getBusinessServiceByName method invoked");
        StringBuilder url = getSearchURLWithParams(tenantId, businessService);
        RequestInfoWrapper requestInfoWrapper = RequestInfoWrapper.builder().requestInfo(requestInfo).build();
        Object result = repository.fetchResult(url, requestInfoWrapper);
        BusinessServiceResponse response = null;
        try {
            response = mapper.convertValue(result, BusinessServiceResponse.class);
        } catch (IllegalArgumentException e) {
            log.error("Failed to parse business service response", e);
            throw new CustomException("PARSING ERROR", "Failed to parse response of workflow business service search");
        }

        if (CollectionUtils.isEmpty(response.getBusinessServices())) {
            log.error("Business service not found for tenant: {}, businessService: {}", tenantId, businessService);
            throw new CustomException("BUSINESSSERVICE_NOT_FOUND", "The businessService " + businessService + " is not found");
        }

        log.debug("Business service fetched successfully");
        return response.getBusinessServices().get(0);
    }


    /*
     * Call the workflow service with the given action and update the status
     * return the updated status of the application
     *
     * */
    public ProcessInstance updateWorkflowStatus(IncidentRequestWrapper wrapper, Object mdmsData) {
        log.trace("WorkflowService::updateWorkflowStatus method invoked");
        IncidentRequest incidentRequest = wrapper.getIncidentRequest();
        log.trace("Fetching priority from IM priority table");
        Priority priority = slaService.getPriorityFromIMPriorityTable(incidentRequest.getIncident());
        log.trace("Creating process instance for workflow");
        ProcessInstance processInstance = getProcessInstanceForIM(incidentRequest, priority);
        log.info("Updating workflow status for incident: {}, tenant: {}",
                incidentRequest.getIncident().getIncidentId(), incidentRequest.getIncident().getTenantId());
        ProcessInstanceRequest workflowRequest = new ProcessInstanceRequest(incidentRequest.getRequestInfo(), Collections.singletonList(processInstance));
        log.debug("Calling workflow transition for incident: {} with action: {}",
                incidentRequest.getIncident().getIncidentId(), processInstance.getAction());
        ProcessInstance updatedProcessInstance = callWorkFlow(workflowRequest);
        String newStatus = updatedProcessInstance.getState().getApplicationStatus();
        incidentRequest.getIncident().setApplicationStatus(newStatus);
        log.info("Workflow status updated for incident: {}. New status: {}", incidentRequest.getIncident().getIncidentId(), newStatus);
        log.trace("Enriching total SLA");
        enrichTotalSla(wrapper, updatedProcessInstance);
        log.trace("Enriching current owner");
        currentOwnerService.enrichCurrentOwner(wrapper, updatedProcessInstance, this.states);
        return updatedProcessInstance;
    }

    private void enrichTotalSla(IncidentRequestWrapper wrapper, ProcessInstance processInstance) {
        log.trace("WorkflowService::enrichTotalSla method invoked");
        IncidentRequest request = wrapper.getIncidentRequest();
        log.debug("Enriching SLA for incident: {}", request.getIncident().getIncidentId());
        RequestInfo requestInfo= request.getRequestInfo();
        String tenantId = request.getIncident().getTenantId();
        String IncidentId = request.getIncident().getIncidentId();

        log.trace("Fetching BusinessHours from MDMS");
        List<Map<String, Object>> businessHourList = fetchBusinessHours(requestInfo, tenantId);

        //get all process instances
        log.trace("Fetching all process instances for SLA and lifecycle calculation");
        List<ProcessInstance> processInstances = getAllProcessInstances(tenantId,IncidentId, requestInfo);

        // Compute first-round resolved / declined timestamps (before any reordering)
        enrichResolvedAndDeclinedTimestamps(wrapper, processInstances);

        // SLA calculation requires oldest-first ordering
        Collections.reverse(processInstances);
        SlaSnapshot sla = computeSla(processInstances, processInstance, this.getStates(), businessHourList);

        IndexView indexView = wrapper.getIndexView();
        indexView.setDefinedTotalSla(sla.definedTotalSla());
        indexView.setStateEnteredTime(sla.stateEnteredTime());
        indexView.setTotalSlaBase(sla.totalSlaBase());
        indexView.setStateSlaDueAt(sla.stateSlaDueAt());
        indexView.setStateSlaWarnAt(sla.stateSlaWarnAt());
        indexView.setTotalSlaDueAt(sla.totalSlaDueAt());
        processInstance.getState().setTotalSlaRemaining(sla.totalSlaRemaining());
    }

    /**
     * SLA values of a ticket at the current instant, plus the fixed anchors readers derive the live
     * remaining values from. The deadlines and {@code totalSlaBase} are null while the matching clock is
     * not running: a closed ticket, or a state without an SLA of its own, keeps its values as written.
     */
    public record SlaSnapshot(long definedTotalSla, Long stateSla, long slaRemaining, long totalSlaRemaining,
                              long stateEnteredTime, Long totalSlaBase,
                              Long stateSlaDueAt, Long stateSlaWarnAt, Long totalSlaDueAt) {
    }

    /**
     * @param processInstances the ticket's workflow history, oldest first. The current instance is
     *                         appended when the history does not end with it yet.
     * @param current          the ticket's current process instance
     */
    public SlaSnapshot computeSla(List<ProcessInstance> processInstances, ProcessInstance current,
                                  List<State> states, List<Map<String, Object>> businessHourList) {
        // Leaving On Hold restarts the SLA, so only the history after the most recent hold counts
        processInstances = new ArrayList<>(slaService.getCurrentSlaCycle(processInstances));
        if (processInstances.isEmpty()) {
            processInstances.add(current);
        }
        BusinessHoursUtil util = new BusinessHoursUtil(businessHourList);
        long businessHoursElapsed = util.calculateBusinessDurationForAllStates(processInstances);
        long definedTotalSla = slaService.computeTotalSla(current.getState().getApplicationStatus(), states, processInstances);
        long totalSlaBase = slaService.computeTotalSlaBase(states, processInstances, businessHourList, current);

        ProcessInstance latestInstance = processInstances.get(processInstances.size() - 1);
        long stateEnteredTime = latestInstance.getAuditDetails().getCreatedTime();
        long elapsedInState = util.calculateBusinessDuration(stateEnteredTime, System.currentTimeMillis());
        boolean totalClockRunning = slaService.isSlaBearingState(latestInstance.getState().getApplicationStatus());
        long totalSlaRemaining = totalClockRunning ? totalSlaBase - elapsedInState : totalSlaBase;

        boolean clockStopped = slaService.isSlaClockStopped(current);
        Long stateSla = current.getState().getSla();
        boolean stateClockRunning = !clockStopped && stateSla != null && stateSla > 0;
        long slaRemaining = (stateSla == null ? 0L : stateSla) - (stateClockRunning ? elapsedInState : 0L);

        Long stateSlaDueAt = null;
        Long stateSlaWarnAt = null;
        if (stateClockRunning) {
            stateSlaDueAt = util.addBusinessDuration(stateEnteredTime, stateSla);
            stateSlaWarnAt = util.addBusinessDuration(stateEnteredTime, Math.round(stateSla * (1 - NEARING_SLA_REMAINING_RATIO)));
        }
        boolean totalAnchored = !clockStopped && totalClockRunning;

        SlaSnapshot snapshot = new SlaSnapshot(definedTotalSla, stateSla, slaRemaining, totalSlaRemaining, stateEnteredTime,
                totalAnchored ? totalSlaBase : null, stateSlaDueAt, stateSlaWarnAt,
                totalAnchored ? util.addBusinessDuration(stateEnteredTime, totalSlaBase) : null);
        log.debug("SLA calculation completed: businessHoursElapsed={}, {}", businessHoursElapsed, snapshot);
        return snapshot;
    }

    /**
     * Fetches a ticket's workflow history and computes its SLA snapshot. Used by the SLA backfill, which
     * walks already indexed tickets without performing a transition.
     */
    public SlaSnapshot computeSla(String tenantId, String incidentId, RequestInfo requestInfo,
                                  List<State> states, List<Map<String, Object>> businessHourList) {
        List<ProcessInstance> processInstances = new ArrayList<>(getAllProcessInstances(tenantId, incidentId, requestInfo));
        if (processInstances.isEmpty()) {
            throw new CustomException("PROCESS_INSTANCE_NOT_FOUND", "No workflow history found for incident " + incidentId);
        }
        Collections.reverse(processInstances);
        return computeSla(processInstances, processInstances.get(processInstances.size() - 1), states, businessHourList);
    }

    public List<Map<String, Object>> fetchBusinessHours(RequestInfo requestInfo, String tenantId) {
        Object mdmsData = mdmsUtils.fetchMDMSData(requestInfo, tenantId, "common-masters", List.of("BusinessHours"), null);

        List<Map<String, Object>> businessHourList;
        try {
            businessHourList = JsonPath.read(
                    mdmsData,
                    "$.MdmsRes['common-masters'].BusinessHours[0].BusinessHours"
            );
        } catch (Exception e) {
            log.error("Failed to parse BusinessHours from MDMS", e);
            throw new CustomException("MDMS_PARSE_ERROR", "Unable to parse BusinessHours from MDMS");
        }

        if (businessHourList == null || businessHourList.isEmpty()) {
            log.error("BusinessHours config missing from MDMS for tenant: {}", tenantId);
            throw new CustomException("MDMS_MISSING", "BusinessHours config missing from MDMS");
        }
        return businessHourList;
    }

    /**
     * Computes first-round resolved and declined timestamps from the workflow history
     * and stores them on IndexView so they are available in every index update.
     */
    private void enrichResolvedAndDeclinedTimestamps(IncidentRequestWrapper wrapper, List<ProcessInstance> processInstances) {
        if (CollectionUtils.isEmpty(processInstances)) {
            return;
        }

        // Ensure chronological order (oldest first) for first-occurrence detection
        List<ProcessInstance> ordered = new ArrayList<>(processInstances);
        ordered.sort(Comparator.comparing(pi -> {
            if (pi.getAuditDetails() != null && pi.getAuditDetails().getCreatedTime() != null) {
                return pi.getAuditDetails().getCreatedTime();
            }
            // fallback to 0 if timestamps are missing
            return 0L;
        }));

        Long firstResolvedTs = null;
        Long firstDeclinedTs = null;

        for (ProcessInstance pi : ordered) {
            State state = pi.getState();
            AuditDetails auditDetails = pi.getAuditDetails();

            if (state == null || auditDetails == null || auditDetails.getCreatedTime() == null) {
                continue;
            }

            String status = state.getApplicationStatus();
            Long ts = auditDetails.getCreatedTime();

            if (status == null) {
                continue;
            }

            if (firstResolvedTs == null && "RESOLVED".equalsIgnoreCase(status)) {
                firstResolvedTs = ts;
            }

            // REJECTED, and RMS_DEVICE_REJECTED after a Tech PoC DECLINE, count as a decline
            if (firstDeclinedTs == null && (REJECTED.equalsIgnoreCase(status) || RMS_DEVICE_REJECTED.equalsIgnoreCase(status))) {
                firstDeclinedTs = ts;
            }

            if (firstResolvedTs != null && firstDeclinedTs != null) {
                break;
            }
        }

        IndexView indexView = wrapper.getIndexView();
        if (indexView == null) {
            indexView = new IndexView();
            wrapper.setIndexView(indexView);
        }

        indexView.setResolvedTimestamp(firstResolvedTs);
        indexView.setDeclinedTimestamp(firstDeclinedTs);
    }

    /**
     * Creates url for search based on given tenantId and businessservices
     *
     * @param tenantId        The tenantId for which url is generated
     * @param businessService The businessService for which url is generated
     * @return The search url
     */
    private StringBuilder getSearchURLWithParams(String tenantId, String businessService) {
        log.trace("WorkflowService::getSearchURLWithParams method invoked");
        StringBuilder url = new StringBuilder(imConfiguration.getWfHost());
        url.append(imConfiguration.getWfBusinessServiceSearchPath());
        url.append("?tenantId=");
        url.append(tenantId);
        url.append("&businessServices=");
        url.append(businessService);
        return url;
    }


    public List<IncidentWrapper> enrichWorkflow(RequestInfo requestInfo, List<IncidentWrapper> incidentWrappers) {
        log.trace("WorkflowService::enrichWorkflow method invoked");
        log.info("Enriching workflow for {} incident wrappers", incidentWrappers.size());

        // FIX ME FOR BULK SEARCH
        log.trace("Grouping incident wrappers by tenantId");
        Map<String, List<IncidentWrapper>> tenantIdToServiceWrapperMap = getTenantIdToServiceWrapperMap(incidentWrappers);

        List<IncidentWrapper> enrichedServiceWrappers = new ArrayList<>();

        for (String tenantId : tenantIdToServiceWrapperMap.keySet()) {

            List<String> serviceRequestIds = new ArrayList<>();

            List<IncidentWrapper> tenantSpecificWrappers = tenantIdToServiceWrapperMap.get(tenantId);

            tenantSpecificWrappers.forEach(pgrEntity -> {
                serviceRequestIds.add(pgrEntity.getIncident().getIncidentId());
            });

            RequestInfoWrapper requestInfoWrapper = RequestInfoWrapper.builder().requestInfo(requestInfo).build();

            log.trace("Fetching process instances for tenant: {} with {} incident IDs", tenantId, serviceRequestIds.size());
            StringBuilder searchUrl = getprocessInstanceSearchURL(tenantId, StringUtils.join(serviceRequestIds, ','));
            Object result = repository.fetchResult(searchUrl, requestInfoWrapper);


            ProcessInstanceResponse processInstanceResponse = null;
            try {
                processInstanceResponse = mapper.convertValue(result, ProcessInstanceResponse.class);
            } catch (IllegalArgumentException e) {
                log.error("Failed to parse process instance response", e);
                throw new CustomException("PARSING ERROR", "Failed to parse response of workflow processInstance search");
            }

            if (CollectionUtils.isEmpty(processInstanceResponse.getProcessInstances()) || processInstanceResponse.getProcessInstances().size() != serviceRequestIds.size())
                throw new CustomException("WORKFLOW_NOT_FOUND", "The workflow object is not found");

            Map<String, Workflow> businessIdToWorkflow = getWorkflow(processInstanceResponse.getProcessInstances());

            tenantSpecificWrappers.forEach(pgrEntity -> {
                pgrEntity.setWorkflow(businessIdToWorkflow.get(pgrEntity.getIncident().getIncidentId()));
            });

            enrichedServiceWrappers.addAll(tenantSpecificWrappers);
        }

        return enrichedServiceWrappers;

    }

    private Map<String, List<IncidentWrapper>> getTenantIdToServiceWrapperMap(List<IncidentWrapper> incidentWrappers) {
        log.trace("WorkflowService::getTenantIdToServiceWrapperMap method invoked");
        Map<String, List<IncidentWrapper>> resultMap = new HashMap<>();
        for (IncidentWrapper incidentWrapper : incidentWrappers) {
            if (resultMap.containsKey(incidentWrapper.getIncident().getTenantId())) {
                resultMap.get(incidentWrapper.getIncident().getTenantId()).add(incidentWrapper);
            } else {
                List<IncidentWrapper> incidentWrapperList = new ArrayList<>();
                incidentWrapperList.add(incidentWrapper);
                resultMap.put(incidentWrapper.getIncident().getTenantId(), incidentWrapperList);
            }
        }
        log.debug("Grouped {} incident wrappers into {} tenant groups", incidentWrappers.size(), resultMap.size());
        return resultMap;
    }

    /**
     * Enriches ProcessInstance Object for workflow
     *
     * @param request
     */
    private ProcessInstance getProcessInstanceForIM(IncidentRequest request, Priority priority) {
        log.trace("WorkflowService::getProcessInstanceForIM method invoked");
        Incident incident = request.getIncident();
        Workflow workflow = request.getWorkflow();
        String action = request.getWorkflow().getAction();
        log.debug("Creating process instance for incident: {} with action: {}", incident.getIncidentId(), action);
        if (action.equalsIgnoreCase("RESOLVE") || action.equalsIgnoreCase("REJECT")) {
            reassignWorkflow(workflow, request, "COMPLAINANT");
        }
//        else if (action.equalsIgnoreCase("OUT_OF_WARRANTY")) {
//            reassignWorkflow(workflow, request, "COMPLAINT_FACILITATOR_2");
//        }
//        else if (request.getIncident()!=null && request.getIncident().getApplicationStatus()!= null &&
//                request.getIncident().getApplicationStatus().trim().equals("PENDING_REVISION") && action.equalsIgnoreCase("SUBMIT")) {
//            reassignWorkflow(workflow, request, "COMPLAINT_FACILITATOR_2");
//        }
        // State SPOC and Tech POC are pooled roles: the states they own are deliberately left
        // unassigned by clearAssigneesForPooledState below, so nothing is reassigned to a named
        // facilitator here any more.
        // The SPOC's and Tech PoC's vendor actions: the server decides, or checks, who gets the ticket.
        resolveVendorAssignee(request);

        ProcessInstance processInstance = new ProcessInstance();
        processInstance.setBusinessId(incident.getIncidentId());
        processInstance.setAction(action);
        processInstance.setModuleName(IM_MODULENAME);
        processInstance.setTenantId(incident.getTenantId());
        BusinessService businessService = getBusinessService(request, priority);
        this.states = businessService.getStates();
        processInstance.setBusinessService(businessService.getBusinessService());
        processInstance.setDocuments(request.getWorkflow().getVerificationDocuments());
        processInstance.setComment(workflow.getComments());

        if(request.getWorkflow().getAction().equalsIgnoreCase("RATE")) {
            processInstance.setRating(workflow.getRating());
        }

        clearAssigneesForPooledState(request, action, this.states);

        if (!CollectionUtils.isEmpty(workflow.getAssignes())) {
            List<User> users = new ArrayList<>();

            workflow.getAssignes().forEach(uuid -> {
                User user = new User();
                user.setUuid(uuid);
                users.add(user);
            });

            processInstance.setAssignes(users);
        }

        return processInstance;
    }

    /**
     * Drops the assignees when the transition lands the ticket in a state owned by a pooled role, so
     * that it belongs to the role rather than to a person.
     * <p>
     * This is how a freshly raised ticket already works: nothing assigns it, so every CRM with
     * jurisdiction over its boundary sees it and any of them can act. The same now holds for the State
     * SPOC and Tech POC states - egov-workflow-v2 authorises a state-changing action purely on the
     * acting user's roles ({@code WorkflowValidator.validateAction}) and never requires them to be the
     * assignee, so leaving the assignee empty is what opens the ticket up to the whole role.
     * <p>
     * The decision is read off the workflow config rather than a hardcoded list of transitions: the
     * roles on the resultant state's state-changing actions are exactly the roles that state waits on,
     * and if all of the human ones are in {@link IMConstants#POOLED_ROLES} the ticket is pooled.
     * Whatever the caller sent as {@code assignes} is discarded for those states - a client pinning the
     * ticket to one facilitator is precisely what this removes.
     * <p>
     * Best-effort: any failure to resolve the resultant state leaves the assignees untouched, which is
     * the behaviour that predates this rule. An assignment must never fail because a lookup failed.
     *
     * @param action the action sent to the workflow engine
     */
    void clearAssigneesForPooledState(IncidentRequest request, String action, List<State> states) {
        Workflow workflow = request.getWorkflow();
        String incidentId = request.getIncident().getIncidentId();
        try {
            State resultantState = findResultantState(request.getIncident().getApplicationStatus(), action, states);
            if (resultantState == null) {
                log.debug("Pooling: resultant state of action {} on incident {} could not be resolved, "
                        + "leaving assignees untouched", action, incidentId);
                return;
            }
            if (!isPooledState(resultantState)) {
                return;
            }
            if (!CollectionUtils.isEmpty(workflow.getAssignes())) {
                log.info("Pooling: discarding assignees {} sent for incident {}, state {} is owned by a pooled role",
                        workflow.getAssignes(), incidentId, resultantState.getState());
            }
            workflow.setAssignes(null);
            log.info("Pooling: incident {} left unassigned in state {} so that every holder of the role can act",
                    incidentId, resultantState.getState());
        } catch (Exception e) {
            log.error("Pooling: failed to decide on assignees for incident {}, leaving them untouched",
                    incidentId, e);
        }
    }

    /**
     * The state the ticket is about to land in, resolved from the business service definition the same
     * way egov-workflow-v2's TransitionService resolves it: the action on the current state names its
     * next state by uuid.
     *
     * @return null when the current state, the action or the next state is not in the definition
     */
    private State findResultantState(String currentApplicationStatus, String action, List<State> states) {
        if (CollectionUtils.isEmpty(states) || StringUtils.isBlank(currentApplicationStatus)
                || StringUtils.isBlank(action)) {
            return null;
        }
        String status = currentApplicationStatus.trim();
        State currentState = states.stream()
                // The config may expose the status either as the state name or as applicationStatus.
                .filter(state -> status.equalsIgnoreCase(state.getState())
                        || status.equalsIgnoreCase(state.getApplicationStatus()))
                .findFirst()
                .orElse(null);
        if (currentState == null || CollectionUtils.isEmpty(currentState.getActions())) {
            return null;
        }
        String nextStateUuid = currentState.getActions().stream()
                .filter(a -> a != null && action.equalsIgnoreCase(a.getAction()))
                .map(Action::getNextState)
                .findFirst()
                .orElse(null);
        if (StringUtils.isBlank(nextStateUuid)) {
            return null;
        }
        return currentOwnerService.findState(nextStateUuid, null, states);
    }

    /**
     * True when every human role that can move the ticket on from this state is a pooled one. A state
     * that also waits on a vendor or a health staff member is not pooled - those are real individuals
     * and the ticket has to reach the right one.
     */
    private boolean isPooledState(State state) {
        List<String> humanRoles = currentOwnerService.resolveOwningSystemRoles(state).stream()
                .filter(role -> imConfiguration.getMachineRoles().stream().noneMatch(role::equalsIgnoreCase))
                .collect(Collectors.toList());
        return !humanRoles.isEmpty()
                && humanRoles.stream().allMatch(role -> POOLED_ROLES.stream().anyMatch(role::equalsIgnoreCase));
    }

    /**
     * Who the ticket goes to on the State SPOC's and Tech PoC's vendor actions (#3380, #3381).
     * <ul>
     *   <li>ASSIGN out of OUT_OF_SCOPE ("issue fixed"), OOS_SEND_BACK and OOW_SEND_BACK return the ticket
     *   to the vendor that was working it. The server sets that vendor, so the client needs no picker;
     *   an assignee the client sent is replaced. No vendor in the history refuses the action.</li>
     *   <li>ASSIGN_NEW_VENDOR must name a vendor, and one from another organisation than the previous
     *   vendor: "same vendor" means the same organisation, as a vendor can have several logins. When an
     *   organisation cannot be resolved the assignment goes ahead, as it did before this check.</li>
     * </ul>
     * Package-private so it can be unit tested without driving a whole workflow transition.
     */
    void resolveVendorAssignee(IncidentRequest request) {
        String action = request.getWorkflow().getAction();
        String status = request.getIncident().getApplicationStatus();
        String incidentId = request.getIncident().getIncidentId();
        boolean backToPreviousVendor = OOS_SEND_BACK.equalsIgnoreCase(action) || OOW_SEND_BACK.equalsIgnoreCase(action)
                || (ASSIGN.equalsIgnoreCase(action) && status != null && OUT_OF_SCOPE.equals(status.trim()));
        if (backToPreviousVendor) {
            String previousVendorUserUuid = findPreviousVendorUserUuid(request);
            if (previousVendorUserUuid == null) {
                throw new CustomException(PREVIOUS_VENDOR_NOT_FOUND,
                        "No vendor has worked this ticket, so it cannot be returned to one.");
            }
            List<String> sent = request.getWorkflow().getAssignes();
            if (!CollectionUtils.isEmpty(sent) && !sent.contains(previousVendorUserUuid)) {
                log.info("{} on incident: {} goes to the previous vendor; ignoring the assignee sent", action, incidentId);
            }
            request.getWorkflow().setAssignes(new ArrayList<>(Collections.singletonList(previousVendorUserUuid)));
            return;
        }
        if (!ASSIGN_NEW_VENDOR.equalsIgnoreCase(action)) {
            return;
        }
        List<String> assignes = request.getWorkflow().getAssignes();
        if (CollectionUtils.isEmpty(assignes) || StringUtils.isBlank(assignes.get(0))) {
            throw new CustomException(NEW_VENDOR_REQUIRED, "Choose the vendor to assign the ticket to.");
        }
        String newVendorUserUuid = assignes.get(0);
        String previousVendorUserUuid = findPreviousVendorUserUuid(request);
        if (previousVendorUserUuid == null) {
            log.info("No previous vendor in the history of incident: {}; nothing to compare", incidentId);
            return;
        }
        if (newVendorUserUuid.equalsIgnoreCase(previousVendorUserUuid)) {
            throw new CustomException(SAME_VENDOR_ORGANISATION, "Choose a vendor from a different organisation.");
        }
        Map<String, String> organisationIdsByUserUuid;
        try {
            organisationIdsByUserUuid = vendorOrganisationUtil.getOrganisationIdsByUserUuids(
                    Arrays.asList(newVendorUserUuid, previousVendorUserUuid), request.getIncident().getTenantId(),
                    request.getRequestInfo());
        } catch (Exception e) {
            log.error("Vendor organisation lookup failed for incident: {}; assigning without the check", incidentId, e);
            return;
        }
        String newOrganisationId = organisationIdsByUserUuid.get(newVendorUserUuid);
        String previousOrganisationId = organisationIdsByUserUuid.get(previousVendorUserUuid);
        if (StringUtils.isBlank(newOrganisationId) || StringUtils.isBlank(previousOrganisationId)) {
            log.warn("Cannot resolve both vendor organisations for incident: {} (new={}, previous={}); assigning without the check",
                    incidentId, newOrganisationId, previousOrganisationId);
            return;
        }
        if (newOrganisationId.equals(previousOrganisationId)) {
            throw new CustomException(SAME_VENDOR_ORGANISATION, "Choose a vendor from a different organisation.");
        }
    }

    /**
     * The user of the vendor that was working the ticket before it went out of scope.
     * <p>
     * The incident carries no vendor: the assignment lives only in the workflow history, so it is read
     * back from there. The most recent transition that parked the ticket with a vendor is, by
     * definition, the previous vendor - which covers both ways into OUT_OF_SCOPE (from
     * PENDINGRESOLUTION and from RMS_DEVICE_PENDINGRESOLUTION) as well as a ticket that already went
     * through PENDING_RESOLUTION_OUT_OF_SCOPE once. When no such transition carries an assignee, the
     * resolver who made the latest vendor submission (out of scope, out of warranty, a revision or an
     * updated quotation) is used instead, which covers the Tech PoC's OOW_SEND_BACK too.
     *
     * @return the user uuid, or null when the ticket never sat with a vendor
     */
    public String findPreviousVendorUserUuid(IncidentRequest request) {
        log.trace("WorkflowService::findPreviousVendorUserUuid method invoked");
        List<ProcessInstance> history = getAllProcessInstances(request.getIncident().getTenantId(),
                request.getIncident().getIncidentId(), request.getRequestInfo());
        if (CollectionUtils.isEmpty(history)) {
            return null;
        }

        // Sorted explicitly rather than trusting the workflow search order, which is an implementation
        // detail - enrichTotalSla has to reverse it before use.
        List<ProcessInstance> newestFirst = history.stream()
                .sorted(Comparator.comparing(
                        (ProcessInstance pi) -> pi.getAuditDetails() != null && pi.getAuditDetails().getLastModifiedTime() != null
                                ? pi.getAuditDetails().getLastModifiedTime() : 0L,
                        Comparator.reverseOrder()))
                .collect(Collectors.toList());

        for (ProcessInstance processInstance : newestFirst) {
            String status = processInstance.getState() != null ? processInstance.getState().getApplicationStatus() : null;
            if (status != null && VENDOR_HOLDING_STATUSES.contains(status.trim())
                    && !CollectionUtils.isEmpty(processInstance.getAssignes())
                    && processInstance.getAssignes().get(0) != null) {
                return processInstance.getAssignes().get(0).getUuid();
            }
        }
        for (ProcessInstance processInstance : newestFirst) {
            if (processInstance.getAction() != null && VENDOR_SUBMISSION_ACTIONS.contains(processInstance.getAction().trim())
                    && processInstance.getAssigner() != null) {
                return processInstance.getAssigner().getUuid();
            }
        }
        return null;
    }

    private void reassignWorkflow(Workflow workflow, IncidentRequest request, String role) {
        reassignWorkflow(workflow, request, role, request.getIncident().getBoundaryCode());
    }

    private void reassignWorkflow(Workflow workflow, IncidentRequest request, String role, String boundaryCode) {
        log.trace("WorkflowService::reassignWorkflow method invoked for role: {} and boundaryCode: {}", role, boundaryCode);
        workflow.setAssignes(null);
        log.debug("Fetching employee details for role: {} at boundary: {}", role, boundaryCode);
        Map<String, String> reassigneeDetails = notificationService.getHRMSEmployee(request, role, boundaryCode);
        List<String> assignee = Arrays.asList(reassigneeDetails.get("employeeUUID"));
        workflow.setAssignes(assignee);
        log.debug("Workflow reassigned to employee with UUID: {}", reassigneeDetails.get("employeeUUID"));
    }

    /**
     * @param processInstances
     */
    public Map<String, Workflow> getWorkflow(List<ProcessInstance> processInstances) {
        log.trace("WorkflowService::getWorkflow method invoked");
        log.debug("Converting {} process instances to workflow map", processInstances.size());
        Map<String, Workflow> businessIdToWorkflow = new HashMap<>();

        processInstances.forEach(processInstance -> {
            List<String> userIds = null;

            if (!CollectionUtils.isEmpty(processInstance.getAssignes())) {
                userIds = processInstance.getAssignes().stream().map(User::getUuid).collect(Collectors.toList());
            }

            Workflow workflow = Workflow.builder()
                    .action(processInstance.getAction())
                    .assignes(userIds)
                    .comments(processInstance.getComment())
                    .rating(processInstance.getRating())
                    .verificationDocuments(processInstance.getDocuments())
                    .build();

            businessIdToWorkflow.put(processInstance.getBusinessId(), workflow);
        });

        log.debug("Successfully converted {} process instances to workflow map", businessIdToWorkflow.size());
        return businessIdToWorkflow;
    }

    /**
     * Computes and sets the workflow-derived index fields (SLA remaining, current owner) for a
     * recovery/resync path (e.g. reindex) that already has the incident's current ProcessInstance
     * but never went through updateWorkflowStatus(). Both depend on this.states being populated,
     * which normally only happens as a side effect of getBusinessService() inside
     * getProcessInstanceForIM() during a real transition; this wrapper performs that
     * same lookup first so they have valid state definitions to work with.
     */
    public void enrichTotalSlaForResync(IncidentRequestWrapper wrapper, ProcessInstance processInstance) {
        log.trace("WorkflowService::enrichTotalSlaForResync method invoked");
        IncidentRequest request = wrapper.getIncidentRequest();
        Priority priority = slaService.getPriorityFromIMPriorityTable(request.getIncident());
        BusinessService businessService = getBusinessService(request, priority);
        this.states = businessService.getStates();
        enrichTotalSla(wrapper, processInstance);
        log.trace("Enriching current owner for resync");
        currentOwnerService.enrichCurrentOwner(wrapper, processInstance, this.states);
    }

    /**
     * Fetches the CURRENT ProcessInstance for an incident directly from the workflow
     * engine (read-only search, no transition), preserving full fidelity (state,
     * assignes as full User objects) unlike {@link #getWorkflow(List)}'s lossy
     * Workflow conversion. Used by recovery/resync paths (e.g. reindex) that need to
     * republish an incident's current workflow snapshot without performing an action.
     */
    public ProcessInstance getLatestProcessInstance(String tenantId, String incidentId, RequestInfo requestInfo) {
        log.trace("WorkflowService::getLatestProcessInstance method invoked");
        return findLatestProcessInstance(tenantId, incidentId, requestInfo).orElseThrow(() -> {
            log.error("No process instance found for incidentId: {}", incidentId);
            return new CustomException("WORKFLOW_NOT_FOUND", "The workflow object is not found for incidentId " + incidentId);
        });
    }

    private Optional<ProcessInstance> findLatestProcessInstance(String tenantId, String incidentId, RequestInfo requestInfo) {
        RequestInfoWrapper requestInfoWrapper = RequestInfoWrapper.builder().requestInfo(requestInfo).build();
        StringBuilder searchUrl = getprocessInstanceSearchURL(tenantId, incidentId);
        Object result = repository.fetchResult(searchUrl, requestInfoWrapper);

        ProcessInstanceResponse processInstanceResponse;
        try {
            processInstanceResponse = mapper.convertValue(result, ProcessInstanceResponse.class);
        } catch (IllegalArgumentException e) {
            log.error("Failed to parse process instance response", e);
            throw new CustomException("PARSING_ERROR", "Failed to parse response of workflow processInstance search");
        }

        if (processInstanceResponse == null || CollectionUtils.isEmpty(processInstanceResponse.getProcessInstances())) {
            return Optional.empty();
        }

        return Optional.of(processInstanceResponse.getProcessInstances().get(0));
    }

    /** The ticket's process instances in its latest cycle (since the last PENDINGFORASSIGNMENT), oldest first. */
    public List<ProcessInstance> getAllProcessInstances(String tenantId, String IncidentId, RequestInfo requestInfo){
        log.trace("WorkflowService::getAllProcessInstances method invoked");
        RequestInfoWrapper requestInfoWrapper = RequestInfoWrapper.builder().requestInfo(requestInfo).build();

        StringBuilder URL = getprocessInstanceSearchURL(tenantId, IncidentId);
        URL.append("&").append("history=true");

        log.trace("Fetching process instance history");
        Object result = repository.fetchResult(URL, requestInfoWrapper);
        ProcessInstanceResponse processInstanceResponse = null;
        try {
            processInstanceResponse = mapper.convertValue(result, ProcessInstanceResponse.class);
        } catch (IllegalArgumentException e) {
            log.error("Failed to parse process instance history response", e);
            throw new CustomException("PARSING ERROR", "Failed to parse response of workflow processInstance search");
        }
        if (processInstanceResponse == null || CollectionUtils.isEmpty(processInstanceResponse.getProcessInstances())) {
            log.debug("No process instances found in history for incident: {}", IncidentId);
            return new ArrayList<>();
        }

        List<ProcessInstance> processInstances =  processInstanceResponse.getProcessInstances();

        // Get latest cycle of the ticket
        Collections.reverse(processInstances);
        int lastIndex = -1;
        for (int i = processInstances.size() - 1; i >= 0; i--) {
            if (PENDINGFORASSIGNMENT.equals(processInstances.get(i).getState().getState())) {
                lastIndex = i;
                break;
            }
        }
        if (lastIndex != -1) {
            return new ArrayList<>(processInstances.subList(lastIndex, processInstances.size()));
        } else {
            return new ArrayList<>(processInstances);
        }
    }


    /**
     * Method to integrate with workflow
     * <p>
     * take the ProcessInstanceRequest as paramerter to call wf-service
     * <p>
     * and return wf-response to sets the resultant status
     */
    ProcessInstance callWorkFlow(ProcessInstanceRequest workflowReq) {
        log.trace("WorkflowService::callWorkFlow method invoked");
        log.info("Calling workflow transition service");

        ProcessInstanceResponse response = null;
        StringBuilder url = new StringBuilder(imConfiguration.getWfHost().concat(imConfiguration.getWfTransitionPath()));
        log.trace("Calling workflow service at URL: {}", url);
        Object optional;
        try {
            optional = repository.fetchResult(url, workflowReq);
        } catch (ServiceCallException e) {
            // Workflow refuses an action the ticket's current state doesn't have with "INVALID ACTION":
            // two people acted on the same ticket and this one lost the race (Q-1).
            if (e.getError() != null && e.getError().contains("INVALID ACTION")) {
                throw new ActionConflictException(TICKET_ALREADY_ACTIONED,
                        "This ticket was updated by someone else. Reload it to see its current status.");
            }
            throw e;
        }
        try {
            response = mapper.convertValue(optional, ProcessInstanceResponse.class);
        } catch (IllegalArgumentException e) {
            log.error("Failed to parse workflow transition response", e);
            throw new CustomException("PARSING_ERROR", "Failed to parse workflow transition response");
        }
        log.debug("Workflow transition completed successfully");
        return response.getProcessInstances().get(0);
    }

    public StringBuilder getprocessInstanceSearchURL(String tenantId, String IncidentId) {
        log.trace("WorkflowService::getprocessInstanceSearchURL method invoked");
        StringBuilder url = new StringBuilder(imConfiguration.getWfHost());
        url.append(imConfiguration.getWfProcessInstanceSearchPath());
        url.append("?tenantId=");
        url.append(tenantId);
        url.append("&businessIds=");
        url.append(IncidentId);
        return url;
    }
}
