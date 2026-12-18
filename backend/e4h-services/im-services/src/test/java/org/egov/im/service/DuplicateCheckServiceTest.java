package org.egov.im.service;

import org.egov.common.contract.request.RequestInfo;
import org.egov.common.contract.request.Role;
import org.egov.common.contract.request.User;
import org.egov.im.repository.IMRepository;
import org.egov.im.util.HfServiceDefsFixture;
import org.egov.im.web.models.AuditDetails;
import org.egov.im.web.models.DuplicateTicket;
import org.egov.im.web.models.Incident;
import org.egov.im.web.models.IncidentRequest;
import org.egov.im.web.models.RequestSearchCriteria;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Covers the duplicate check of facility user issues by facility + issue type (SEM 4.0 Ticket Reporting).
 */
class DuplicateCheckServiceTest {

    private static final String FACILITY = "FAC_1";

    private final Map<String, Object> mdmsData = HfServiceDefsFixture.mdmsData();

    // Open tickets returned by the fake repository, and the criteria it was last queried with
    private List<Incident> openTickets = new ArrayList<>();
    private RequestSearchCriteria lastCriteria;

    private final DuplicateCheckService service = new DuplicateCheckService(new IMRepository(null, null, null, null) {
        @Override
        public List<Incident> getIncidents(RequestSearchCriteria criteria) {
            lastCriteria = criteria;
            return openTickets;
        }
    });

    {
        ReflectionTestUtils.setField(service, "openTicketStatuses", Set.of("PENDINGFORASSIGNMENT", "PENDINGRESOLUTION"));
    }

    @Test
    void facilityUserTicketWithOpenMatchIsRefused() {
        openTickets = List.of(ticket("IM-2", 200L), ticket("IM-1", 100L));
        CustomException e = assertThrows(CustomException.class,
                () -> service.checkOnCreate(request("INVERTER", "INVERTER_NOT_WORKING"), mdmsData));
        assertEquals("DUPLICATE_TICKET", e.getCode());
        assertTrue(e.getMessage().contains("IM-2") && e.getMessage().contains("IM-1"));
        assertEquals(FACILITY, lastCriteria.getBoundaryCode());
        assertEquals(Set.of("INVERTER"), lastCriteria.getIncidentType());
        assertNull(lastCriteria.getIncidentSubType(), "any open ticket of the component counts");
        assertEquals(Set.of("PENDINGFORASSIGNMENT", "PENDINGRESOLUTION"), lastCriteria.getApplicationStatus());
    }

    @Test
    void ticketWithoutMatchPasses() {
        IncidentRequest request = request("INVERTER", "INVERTER_NOT_WORKING");
        assertDoesNotThrow(() -> service.checkOnCreate(request, mdmsData));
    }

    @Test
    void onlyFacilityUserIssuesOtherThanSupportAreChecked() {
        assertTrue(service.isApplicable(request("INVERTER", "INVERTER_NOT_WORKING").getIncident(), mdmsData));
        assertTrue(service.isApplicable(request("Theft", "THEFT_BATTERY").getIncident(), mdmsData));
        assertFalse(service.isApplicable(request("ADDITIONAL SUPPORT", "ADDITIONAL_SUPPORT_SHIFTING_REQUIRED").getIncident(), mdmsData));
        assertFalse(service.isApplicable(request("INVERTER", "ShutdownInverter").getIncident(), mdmsData), "CRM issue");
        assertFalse(service.isApplicable(request("Theft", "TheftBattery").getIncident(), mdmsData), "CRM issue");
    }

    @Test
    void issueTypeCheckForTheReportingScreen() {
        assertTrue(service.isApplicable("INVERTER", mdmsData));
        assertFalse(service.isApplicable("additional support", mdmsData));
        assertFalse(service.isApplicable("Change Over Switch", mdmsData), "not an HF component");
        assertFalse(service.isApplicable(" ", mdmsData));
    }

    @Test
    void duplicateTicketsCarryNumberStatusAndDate() {
        List<DuplicateTicket> duplicates = service.toDuplicateTickets(List.of(ticket("IM-1", 100L)));
        assertEquals(1, duplicates.size());
        assertEquals("IM-1", duplicates.get(0).getIncidentId());
        assertEquals("INVERTER", duplicates.get(0).getIncidentType());
        assertEquals("INVERTER_DISPLAY_ISSUE", duplicates.get(0).getIncidentSubType());
        assertEquals("PENDINGFORASSIGNMENT", duplicates.get(0).getApplicationStatus());
        assertEquals(100L, duplicates.get(0).getCreatedTime());
    }

    private IncidentRequest request(String type, String subType) {
        User userInfo = User.builder().uuid("user-1")
                .roles(List.of(Role.builder().code("EMPLOYEE").build())).build();
        return IncidentRequest.builder()
                .requestInfo(RequestInfo.builder().userInfo(userInfo).build())
                .incident(Incident.builder().tenantId("in").boundaryCode(FACILITY)
                        .incidentType(type).incidentSubType(subType).build())
                .build();
    }

    private static Incident ticket(String incidentId, long createdTime) {
        return Incident.builder()
                .incidentId(incidentId)
                .incidentType("INVERTER")
                .incidentSubType("INVERTER_DISPLAY_ISSUE")
                .applicationStatus("PENDINGFORASSIGNMENT")
                .auditDetails(AuditDetails.builder().createdTime(createdTime).build())
                .build();
    }
}
