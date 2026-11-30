package org.egov.im.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.egov.common.contract.request.RequestInfo;
import org.egov.im.repository.IMRepository;
import org.egov.im.util.MDMSUtils;
import org.egov.im.web.models.RmsDeduplicationRequest;
import org.egov.im.web.models.RmsDeduplicationResponse;
import org.egov.tracer.model.CustomException;
import org.junit.jupiter.api.Test;

import java.util.Collection;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Covers how RMSDeduplicationCategory on MDMS ServiceDefs picks the sub-types that block an RMS alert.
 */
class RmsDeduplicationServiceTest {

    private static final String SERVICE_DEFS = """
            {"MdmsRes": {"Incident": {"ServiceDefs": [
              {"serviceCode": "PanelLowGeneration", "active": true, "RMSDeduplicationCategory": ["LOW_GENERATION"]},
              {"serviceCode": "BatteryBurntDamaged", "active": true, "RMSDeduplicationCategory": ["BURNT_DISCONNECTED", "deep_discharging", "OVERCHARGING"]},
              {"serviceCode": "TheftInverter", "active": true, "RMSDeduplicationCategory": ["ALL"]},
              {"serviceCode": "InactiveShifting", "active": false, "RMSDeduplicationCategory": ["ALL"]},
              {"serviceCode": "InverterDisplayIssue", "active": true}
            ]}}}
            """;

    private final MDMSUtils mdmsUtils = mock(MDMSUtils.class);
    private final IMRepository repository = mock(IMRepository.class);
    private final RmsDeduplicationService service = new RmsDeduplicationService(mdmsUtils, repository);

    private void mdmsReturns(String json) throws Exception {
        Object mdms = new ObjectMapper().readValue(json, Object.class);
        when(mdmsUtils.fetchMDMSData(any(), eq("in"), eq("Incident"), eq(List.of("ServiceDefs")), isNull()))
                .thenReturn(mdms);
    }

    private static RmsDeduplicationRequest request(String alertSubType) {
        return RmsDeduplicationRequest.builder()
                .requestInfo(new RequestInfo())
                .tenantId("in")
                .facilityId(" FAC-1 ")
                .alertSubType(alertSubType)
                .build();
    }

    @SuppressWarnings("unchecked")
    private Collection<String> countedSubTypes() {
        var captor = org.mockito.ArgumentCaptor.forClass(Collection.class);
        verify(repository).countOpenIncidentsAtFacility(eq("in"), eq("FAC-1"), captor.capture());
        return captor.getValue();
    }

    @Test
    void matchingCategoryAndAllAreBlocking() throws Exception {
        mdmsReturns(SERVICE_DEFS);
        when(repository.countOpenIncidentsAtFacility(any(), any(), any())).thenReturn(2);

        RmsDeduplicationResponse response = service.check(request("LOW_GENERATION"));

        assertTrue(response.getDuplicate());
        assertEquals(2, response.getCount());
        assertEquals(List.of("PanelLowGeneration", "TheftInverter"), response.getBlockingSubTypes());
        assertEquals(List.of("PanelLowGeneration", "TheftInverter"), List.copyOf(countedSubTypes()));
    }

    @Test
    void oneServiceDefCanBlockSeveralAlertSubTypesCaseInsensitively() throws Exception {
        mdmsReturns(SERVICE_DEFS);

        RmsDeduplicationResponse response = service.check(request("DEEP_DISCHARGING"));

        assertEquals(List.of("BatteryBurntDamaged", "TheftInverter"), response.getBlockingSubTypes());
    }

    @Test
    void inactiveAndUntaggedServiceDefsNeverBlock() throws Exception {
        mdmsReturns(SERVICE_DEFS);

        RmsDeduplicationResponse response = service.check(request("HIGH_VOLTAGE"));

        assertEquals(List.of("TheftInverter"), response.getBlockingSubTypes());
    }

    @Test
    void noOpenTicketIsNotADuplicate() throws Exception {
        mdmsReturns(SERVICE_DEFS);
        when(repository.countOpenIncidentsAtFacility(any(), any(), any())).thenReturn(0);

        RmsDeduplicationResponse response = service.check(request("SHUTDOWN"));

        assertFalse(response.getDuplicate());
        assertEquals(0, response.getCount());
    }

    @Test
    void mdmsFailureIsReportedAsAnError() {
        when(mdmsUtils.fetchMDMSData(any(), any(), any(), any(), any())).thenThrow(new RuntimeException("timeout"));

        CustomException e = assertThrows(CustomException.class, () -> service.check(request("SHUTDOWN")));
        assertEquals("RMS_DEDUPLICATION_MDMS_ERROR", e.getCode());
        verifyNoInteractions(repository);
    }
}
