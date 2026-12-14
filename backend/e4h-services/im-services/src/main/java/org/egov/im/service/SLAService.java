package org.egov.im.service;

import org.egov.im.repository.IMPriorityRepository;
import org.egov.im.web.models.IMPrioritySearchCriteria;
import org.egov.im.web.models.Incident;
import org.egov.im.util.BusinessHoursUtil;
import org.egov.im.util.HfServiceDefs;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.Priority;
import org.egov.im.web.models.workflow.ProcessInstance;
import org.egov.im.web.models.workflow.State;
import org.egov.tracer.model.CustomException;
import com.jayway.jsonpath.JsonPath;

import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.util.CollectionUtils;

import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import static org.egov.im.util.IMConstants.*;

@Slf4j
@Service
public class SLAService {

    private  final IMPriorityRepository imPriorityRepository;

    @Autowired
    public SLAService(IMPriorityRepository imPriorityRepository){
        this.imPriorityRepository = imPriorityRepository;
    }


    /**
     * Returns the part of the workflow history that the SLA is measured over. Taking a ticket off
     * hold resets its SLA, so everything up to and including the most recent
     * {@code OUT_OF_WARRANTY_ON_HOLD} instance is dropped. While the ticket is still on hold the
     * result is empty, which leaves no SLA defined and none elapsed.
     *
     * @param processInstances workflow history, oldest first
     */
    public List<ProcessInstance> getCurrentSlaCycle(List<ProcessInstance> processInstances) {
        for (int i = processInstances.size() - 1; i >= 0; i--) {
            if (OUT_OF_WARRANTY_ON_HOLD.equals(processInstances.get(i).getState().getApplicationStatus())) {
                return new ArrayList<>(processInstances.subList(i + 1, processInstances.size()));
            }
        }
        return processInstances;
    }

    public long computeTotalSlaRemaining( List<State> states, List<ProcessInstance> processInstances, List<Map<String, Object>> businessHourList, ProcessInstance currentProcessInstance) {
        return computeTotalSlaRemaining(states, processInstances, businessHourList, currentProcessInstance, false);
    }

    /**
     * Total SLA remaining at the moment the ticket entered its current state, i.e. before any time was
     * spent in it. Readers derive the live value as this minus the business time elapsed since then,
     * which is what {@link #computeTotalSlaRemaining} returns for the current instant.
     */
    public long computeTotalSlaBase(List<State> states, List<ProcessInstance> processInstances, List<Map<String, Object>> businessHourList, ProcessInstance currentProcessInstance) {
        return computeTotalSlaRemaining(states, processInstances, businessHourList, currentProcessInstance, true);
    }

    /** States whose time counts against the ticket's total SLA. */
    public boolean isSlaBearingState(String state) {
        return state != null && (PENDINGFORASSIGNMENT.equals(state) || PENDINGATVENDOR.equals(state)
                || state.startsWith(PENDING_ASSIGNMENT_PREFIX) || state.startsWith(PENDINGFORASSIGNMENT_PREFIX)
                || state.startsWith(PENDING_RESOLUTION_PREFIX)
                || RMS_DEVICE_PENDING_TECH_POC.equals(state) || RMS_DEVICE_PENDINGRESOLUTION.equals(state)
                || OUT_OF_SCOPE.equals(state)
                // Round families (SEM 4.0): every Tech PoC review round, revision round, updated
                // quotation and SPOC quotation review. PENDING_RESOLUTION_SENT_BACK is covered above.
                || state.startsWith(OUT_OF_WARRANTY_PENDING_TECH_POC) || state.startsWith(PENDING_REVISION)
                || state.startsWith(PENDING_UPDATED_QUOTATION) || state.startsWith(PENDING_SPOC_QUOTATION_REVIEW));
    }

    /**
     * The state that positively follows {@code currentState}, whose SLA is added to the ticket's total
     * ahead of time, or null when none is. Shared by {@link #computeTotalSla} and the remaining-SLA
     * computation.
     */
    static String followUpSlaState(String currentState) {
        if (currentState == null) {
            return null;
        }
        if (PENDINGFORASSIGNMENT.equals(currentState) || PENDINGFORASSIGNMENT_THEFT.equals(currentState)) {
            return PENDINGATVENDOR;
        }
        if (PENDINGFORASSIGNMENT_RMS_DEVICE.equals(currentState)) {
            return RMS_DEVICE_PENDING_TECH_POC;
        }
        if (RMS_DEVICE_PENDING_TECH_POC.equals(currentState)) {
            return RMS_DEVICE_PENDINGRESOLUTION;
        }
        if (currentState.startsWith(OUT_OF_WARRANTY_PENDING_TECH_POC)) {
            return PENDING_ASSIGNMENT_OUT_OF_WARRANTY; // every review round: approval is the forward path
        }
        if (OUT_OF_SCOPE.equals(currentState)) {
            return PENDING_RESOLUTION_OUT_OF_SCOPE;
        }
        if (PENDING_REVISION.equals(currentState)) {
            return OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_2;
        }
        if (PENDING_REVISION_ROUND_2.equals(currentState)) {
            return OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_3;
        }
        if (PENDING_REVISION_ROUND_3.equals(currentState)) {
            return OUT_OF_WARRANTY_PENDING_TECH_POC_ROUND_4;
        }
        if (currentState.startsWith(PENDING_UPDATED_QUOTATION)) {
            // PENDING_UPDATED_QUOTATION[_ROUND_n] -> PENDING_SPOC_QUOTATION_REVIEW[_ROUND_n]
            return PENDING_SPOC_QUOTATION_REVIEW + currentState.substring(PENDING_UPDATED_QUOTATION.length());
        }
        if (currentState.startsWith(PENDING_SPOC_QUOTATION_REVIEW)) {
            return PENDING_RESOLUTION_OUT_OF_WARRANTY;
        }
        if (currentState.startsWith(PENDING_ASSIGNMENT_PREFIX)) {
            return PENDING_RESOLUTION_PREFIX + currentState.replace(PENDING_ASSIGNMENT_PREFIX, "");
        }
        return null;
    }

    /**
     * Closed tickets keep the SLA values written when they closed. Mirrors the set the SLA cron used to
     * skip: terminal states plus the resolved / rejected statuses awaiting closure.
     */
    public boolean isSlaClockStopped(ProcessInstance processInstance) {
        State state = processInstance.getState();
        return Boolean.TRUE.equals(state.getIsTerminateState())
                || SLA_CLOCK_STOPPED_STATUSES.contains(state.getApplicationStatus());
    }

    private long computeTotalSlaRemaining(List<State> states, List<ProcessInstance> processInstances, List<Map<String, Object>> businessHourList,
                                          ProcessInstance currentProcessInstance, boolean excludeCurrentStateElapsed) {
        BusinessHoursUtil businessHoursUtil = new BusinessHoursUtil(businessHourList);

        Map<String, Long> stateToSlaMap = new HashMap<>();
        for (State state : states) {
            String key = state.getApplicationStatus();
            if (key != null && state.getSla() != null) {
                stateToSlaMap.put(key, state.getSla());
            }
        }
        if(processInstances.isEmpty() || !processInstances.get(processInstances.size() - 1).getState().getState().equals(currentProcessInstance.getState().getState())){
            processInstances.add(currentProcessInstance);
        }
        long remainingTotalSla = 0;

        for (int i = 0; i < processInstances.size(); i++) {
            ProcessInstance current = processInstances.get(i);
            String state = current.getState().getApplicationStatus();

            if (isSlaBearingState(state)) {
                long prevStateTime = current.getAuditDetails().getCreatedTime();
                ZonedDateTime zonedPrevStateTime = ZonedDateTime.ofInstant(Instant.ofEpochMilli(prevStateTime), ZoneId.of(ASIA_KOLKATA));
                ZonedDateTime zonedNextStateTime;
                if (i + 1 < processInstances.size()) {
                    long nextStateTime = processInstances.get(i + 1).getAuditDetails().getCreatedTime();
                    zonedNextStateTime = ZonedDateTime.ofInstant(Instant.ofEpochMilli(nextStateTime), ZoneId.of(ASIA_KOLKATA));
                } else if (excludeCurrentStateElapsed) {
                    zonedNextStateTime = zonedPrevStateTime;
                } else {
                    zonedNextStateTime = ZonedDateTime.now(ZoneId.of(ASIA_KOLKATA));
                }
                long currentStateTimeSpent = businessHoursUtil.calculateBusinessDuration(zonedPrevStateTime, zonedNextStateTime);
                long currentStateDefinedSla = stateToSlaMap.getOrDefault(state, 0L);
                if(i + 1 >= processInstances.size() || currentStateDefinedSla-currentStateTimeSpent<0){
                    remainingTotalSla += currentStateDefinedSla-currentStateTimeSpent;
                }
            }
        }
        String currentState = currentProcessInstance.getState().getApplicationStatus();
        String followUp = followUpSlaState(currentState);
        if (followUp != null) {
            remainingTotalSla += stateToSlaMap.getOrDefault(followUp, 0L);
            log.debug("Computed remaining SLA | currentState={} followUp={} totalSlaRemaining={}",
                    currentState, followUp, remainingTotalSla);
        }

        return remainingTotalSla;
    }

    public long computeTotalSla(String currentState, List<State> states, List<ProcessInstance> processInstances) {
        log.info("SLAService::computeTotalSla called | currentState={}", currentState);
        Map<String, Long> stateToSlaMap = new HashMap<>();
        for (State state : states) {
            String key = state.getApplicationStatus();
            if (key != null && state.getSla() != null) {
                stateToSlaMap.put(key, state.getSla());
            }
        }
        long totalSla = 0;
        //calculating sla for all states till current state
        List<String> previousStates = processInstances
                .stream()
                .map(p -> p.getState().getApplicationStatus())
                .collect(Collectors.toList());
        if(previousStates.isEmpty() || !previousStates.get(previousStates.size() - 1).equals(currentState)){
            previousStates.add(currentState);
        }
        for (String state : previousStates) {
            if (isSlaBearingState(state)) {
                totalSla += stateToSlaMap.getOrDefault(state, 0L);
            }
        }

        //add positive follow-up state
        String followUp = followUpSlaState(currentState);
        if (followUp != null) {
            totalSla += stateToSlaMap.getOrDefault(followUp, 0L);
            log.debug("Computed SLA | currentState={} followUp={} totalSla={}", currentState, followUp, totalSla);
        }
        return totalSla;
    }

    public Priority getPriorityFromMDMS(IncidentRequest request, Object mdmsData) {
        String serviceCode = request.getIncident().getIncidentSubType();
        String assetType = request.getIncident().getIncidentType();
        log.info("SLAService::getPriorityFromMDMS called | assetType={} serviceCode={}", assetType, serviceCode);
        String jsonPath = MDMS_SERVICEDEF_SEARCH.replace("{SERVICEDEF}", serviceCode);
        List<Object> res;
        try {
            res = JsonPath.read(mdmsData, jsonPath);
        } catch (Exception e) {
            throw new CustomException(
                "JSONPATH_ERROR",
                "Failed to parse MDMS response for service code: " + serviceCode + ". Error: " + e.getMessage()
            );
        }
        if (CollectionUtils.isEmpty(res)) {
            throw new CustomException(
                "INVALID_SERVICECODE",
                "The service code: " + serviceCode + " is not present in MDMS"
            );
        }
        for (Object obj : res) {
            try {
                if (obj instanceof Map) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> map = (Map<String, Object>) obj;
                    String menuPath = getStringValue(map, "menuPath");
                    String mdmsServiceCode = getStringValue(map, "serviceCode");
                    if (assetType.equals(menuPath) && serviceCode.equals(mdmsServiceCode)) {
                        String priorityStr = getStringValue(map, "priority");
                        return Priority.fromString(priorityStr);
                    }
                }
            } catch (Exception e) {
                throw new CustomException(
                    "MDMS_DATA_ERROR",
                    "Error processing MDMS data: " + e.getMessage()
                );
            }
        }
        // Log when default priority is used - could indicate missing MDMS configuration
        log.warn("No priority found in MDMS for assetType: {} and serviceCode: {}, using default priority: MEDIUM",
                 assetType, serviceCode);
        return Priority.MEDIUM;
    }

    private String getStringValue(Map<String, Object> map, String key) {
        Object value = map.get(key);
        return value != null ? String.valueOf(value) : null;
    }

    /**
     * Ticket priority. A ticket reported with a component (SEM 4.0 Ticket Reporting) takes the
     * highest priority among its observations, read from their MDMS Incident.ServiceDefs entries of
     * channel HF; any other ticket (CRM, RMS, created before) keeps the im_services_priority table
     * lookup on incidentType/incidentSubType/systemFunctional.
     */
    public Priority resolvePriority(Incident incident, Object mdmsData) {
        log.trace("SLAService::resolvePriority method invoked");
        Priority observationPriority = getPriorityFromObservations(incident, mdmsData);
        if (observationPriority != null) {
            return observationPriority;
        }
        return getPriorityFromIMPriorityTable(incident);
    }

    private Priority getPriorityFromObservations(Incident incident, Object mdmsData) {
        if (incident.getComponent() == null || incident.getComponent().isBlank()) {
            return null;
        }
        List<Priority> priorities = HfServiceDefs.forObservations(mdmsData, incident).stream()
                .map(HfServiceDefs::priorityOf)
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toList());
        if (priorities.isEmpty()) {
            log.warn("No MDMS priority found for component: {} and observations: {}", incident.getComponent(), incident.getObservations());
            return null;
        }
        Priority priority = imPriorityRepository.getMaxPriority(priorities);
        log.debug("Priority {} resolved from observations {} of component {}", priority, incident.getObservations(), incident.getComponent());
        return priority;
    }

    public Priority getPriorityFromIMPriorityTable(Incident incident) {
        String stateTenantId = incident.getTenantId().split("\\.")[0];
        IMPrioritySearchCriteria criteria = IMPrioritySearchCriteria.builder()
                .tenantId(stateTenantId)
                .incidentType(incident.getIncidentType())
                .incidentSubType(incident.getIncidentSubType())
                .systemFunctional(incident.getSystemFunctional())
                .build();
        return imPriorityRepository.getPriority(criteria);
    }
}