package org.egov.im.service;

import lombok.extern.slf4j.Slf4j;
import org.egov.im.repository.IMRepository;
import org.egov.im.util.HfServiceDefs;
import org.egov.im.web.models.DuplicateTicket;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.RequestSearchCriteria;
import org.egov.tracer.model.CustomException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.CollectionUtils;
import org.springframework.util.StringUtils;

import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import static org.egov.im.util.IMConstants.HF_SUPPORT_TYPE;

/**
 * Duplicate check of facility user tickets (SEM 4.0 Ticket Reporting): a ticket of an HF issue is a
 * duplicate of an open ticket of the same facility (boundaryCode) and the same issue type (component),
 * whoever raised it, and its creation is refused. Additional Support is never checked.
 */
@Slf4j
@Service
public class DuplicateCheckService {

    // Upper bound on the matches read back - only the newest one is linked, the rest are shown
    private static final int MAX_DUPLICATES = 20;

    private final IMRepository repository;

    @Value("#{'${workflow.ticket.open.statuses}'.split(',')}")
    private Set<String> openTicketStatuses;

    @Autowired
    public DuplicateCheckService(IMRepository repository) {
        this.repository = repository;
    }

    /**
     * Whether tickets of the issue type are checked for duplicates: every HF component except
     * Additional Support.
     */
    public boolean isApplicable(String incidentType, Object mdmsData) {
        return StringUtils.hasText(incidentType)
                && !HF_SUPPORT_TYPE.equalsIgnoreCase(incidentType.trim())
                && HfServiceDefs.isHfType(mdmsData, incidentType);
    }

    /**
     * Whether a ticket being created is checked: an HF issue (type and sub-type) other than Additional Support.
     */
    public boolean isApplicable(Incident incident, Object mdmsData) {
        return isApplicable(incident.getIncidentType(), mdmsData) && HfServiceDefs.isHfIssue(mdmsData, incident);
    }

    /**
     * Open tickets of the facility for the issue type, newest first.
     */
    public List<Incident> findOpenTickets(String tenantId, String boundaryCode, String incidentType) {
        RequestSearchCriteria criteria = RequestSearchCriteria.builder()
                .tenantId(tenantId)
                .boundaryCode(boundaryCode)
                .incidentType(Collections.singleton(incidentType.trim()))
                .applicationStatus(openTicketStatuses)
                .sortOrder(RequestSearchCriteria.SortOrder.DESC)
                .limit(MAX_DUPLICATES)
                .offset(0)
                .build();
        List<Incident> incidents = repository.getIncidents(criteria);
        log.debug("Found {} open tickets for boundaryCode={} incidentType={}", incidents.size(), boundaryCode, incidentType);
        return incidents;
    }

    public List<DuplicateTicket> toDuplicateTickets(List<Incident> incidents) {
        return incidents.stream()
                .map(incident -> DuplicateTicket.builder()
                        .incidentId(incident.getIncidentId())
                        .incidentType(incident.getIncidentType())
                        .incidentSubType(incident.getIncidentSubType())
                        .applicationStatus(incident.getApplicationStatus())
                        .createdTime(incident.getAuditDetails() != null ? incident.getAuditDetails().getCreatedTime() : null)
                        .reporterType(incident.getReporterType())
                        .build())
                .collect(Collectors.toList());
    }

    /**
     * Applies the duplicate check to a ticket being created: refused for everyone while an open
     * ticket exists for the same facility and issue type.
     */
    public void checkOnCreate(IncidentRequest request, Object mdmsData) {
        Incident incident = request.getIncident();
        List<Incident> matches = findOpenTickets(incident.getTenantId(), incident.getBoundaryCode(), incident.getIncidentType());
        if (CollectionUtils.isEmpty(matches)) {
            return;
        }
        List<String> matchIds = matches.stream().map(Incident::getIncidentId).collect(Collectors.toList());
        log.info("Ticket for boundaryCode={} incidentType={} refused, open tickets: {}",
                incident.getBoundaryCode(), incident.getIncidentType(), matchIds);
        throw new CustomException("DUPLICATE_TICKET",
                "An open ticket already exists for this facility and issue type " + incident.getIncidentType() + ": " + matchIds);
    }
}
